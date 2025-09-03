const form = document.getElementById("campaignForm");
const launchBtn = document.getElementById("launchBtn");
const emotionOptions = document.querySelectorAll(".emotion-option");
const platformOptions = document.querySelectorAll(".platform-option");
const sessionList = document.getElementById("sessionList");
const chatMessages = document.getElementById("chatMessages");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const newChatBtn = document.getElementById("newChatBtn");
const editCampaignBtn = document.getElementById("editCampaignBtn");
const chatTitle = document.getElementById("chatTitle");
const chatSubtitle = document.getElementById("chatSubtitle");

let sessions = [];
let activeSession = null;
let videoJobs = {};

// API Base URL - adjust this based on your server setup
const API_BASE = window.location.origin + '/api';

// Initialize
document.addEventListener('DOMContentLoaded', function() {
  validateForm();
  loadSessions();
  checkServerHealth();
});

// Check server health on load
async function checkServerHealth() {
  try {
    const response = await fetch(`${API_BASE}/health`);
    const data = await response.json();
    console.log('Server health:', data);
    
    if (!data.success) {
      showNotification('Server connection failed', 'error');
    }
  } catch (error) {
    console.error('Server health check failed:', error);
    showNotification('Unable to connect to server', 'error');
  }
}

// Load campaigns from server
async function loadSessions() {
  try {
    const response = await fetch(`${API_BASE}/campaigns`);
    const data = await response.json();
    
    if (data.success) {
      sessions = data.campaigns || [];
      renderSessions();
    }
  } catch (error) {
    console.error('Failed to load campaigns:', error);
    renderSessions(); // Render empty state
  }
}

// Save campaign to server
async function saveCampaign(campaign) {
  try {
    const response = await fetch(`${API_BASE}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(campaign)
    });
    
    const data = await response.json();
    
    if (data.success) {
      return data.campaign;
    } else {
      throw new Error(data.error || 'Failed to save campaign');
    }
  } catch (error) {
    console.error('Failed to save campaign:', error);
    showNotification('Failed to save campaign', 'error');
    return null;
  }
}

// Generate AI reply using server
async function generateAIReply(input, campaignData) {
  try {
    showTypingIndicator();
    
    // Determine request type based on input
    let requestType = 'standard_reply';
    if (input.toLowerCase().includes('video prompt') || input.toLowerCase().includes('generate prompt')) {
      requestType = 'video_prompt';
    } else if (input.toLowerCase().includes('content ideas') || input.toLowerCase().includes('ideas')) {
      requestType = 'content_ideas';
    } else if (input.toLowerCase().includes('generate video') || input.toLowerCase().includes('create video')) {
      requestType = 'video_prompt'; // This will trigger video generation too
    }
    
    const response = await fetch(`${API_BASE}/generate-reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        input: input,
        campaignData: campaignData,
        requestType: requestType
      })
    });
    
    const data = await response.json();
    hideTypingIndicator();
    
    if (data.success) {
      // Handle video job if present
      if (data.response.videoJob) {
        videoJobs[data.response.videoJob.jobId] = data.response.videoJob;
        // Start polling for video status
        pollVideoStatus(data.response.videoJob.jobId, campaignData.id);
      }
      
      return data.response.text;
    } else {
      throw new Error(data.error || 'Failed to generate reply');
    }
  } catch (error) {
    hideTypingIndicator();
    console.error('Failed to generate AI reply:', error);
    return `Sorry, I encountered an error: ${error.message}. Please try again or check your server connection.`;
  }
}

// Poll video generation status
async function pollVideoStatus(jobId, campaignId) {
  try {
    const response = await fetch(`${API_BASE}/video-status/${jobId}`);
    const data = await response.json();
    
    if (data.success) {
      const job = data.job;
      videoJobs[jobId] = job;
      
      if (job.status === 'completed') {
        // Add completion message to chat
        const session = sessions.find(s => s.id === campaignId);
        if (session) {
          session.messages.push({
            sender: "ai",
            text: `🎬 Video generation completed! Your video is ready: ${job.videoUrl}`,
            timestamp: new Date().toLocaleTimeString(),
            videoUrl: job.videoUrl,
            thumbnailUrl: job.thumbnailUrl
          });
          
          if (activeSession === campaignId) {
            renderMessages();
          }
        }
      } else if (job.status === 'failed') {
        const session = sessions.find(s => s.id === campaignId);
        if (session) {
          session.messages.push({
            sender: "ai",
            text: `❌ Video generation failed: ${job.error || 'Unknown error'}`,
            timestamp: new Date().toLocaleTimeString()
          });
          
          if (activeSession === campaignId) {
            renderMessages();
          }
        }
      } else if (job.status === 'processing') {
        // Continue polling after 5 seconds
        setTimeout(() => pollVideoStatus(jobId, campaignId), 5000);
      }
    }
  } catch (error) {
    console.error('Failed to check video status:', error);
  }
}

// Show notification
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <div class="notification-content">
      <span>${message}</span>
      <button onclick="this.parentElement.parentElement.remove()">×</button>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  // Auto remove after 5 seconds
  setTimeout(() => {
    if (notification.parentElement) {
      notification.remove();
    }
  }, 5000);
}

// Select emotion with animation
emotionOptions.forEach(opt => {
  opt.addEventListener("click", () => {
    emotionOptions.forEach(o => {
      o.classList.remove("active");
      o.style.transform = "scale(1)";
    });
    opt.classList.add("active");
    opt.style.transform = "scale(1.05)";
    setTimeout(() => {
      opt.style.transform = "scale(1)";
    }, 150);
    validateForm();
  });
});

// Select platform with animation
platformOptions.forEach(opt => {
  opt.addEventListener("click", () => {
    platformOptions.forEach(o => {
      o.classList.remove("active");
      o.style.transform = "scale(1)";
    });
    opt.classList.add("active");
    opt.style.transform = "scale(1.05)";
    setTimeout(() => {
      opt.style.transform = "scale(1)";
    }, 150);
    validateForm();
  });
});

// Form validation with real-time feedback
function validateForm() {
  const name = document.getElementById("campaignName").value.trim();
  const voice = document.getElementById("brandVoice").value.trim();
  const emotion = document.querySelector(".emotion-option.active");
  const platform = document.querySelector(".platform-option.active");
  
  if (name && voice && emotion && platform) {
    launchBtn.classList.add("enabled");
    launchBtn.disabled = false;
  } else {
    launchBtn.classList.remove("enabled");
    launchBtn.disabled = true;
  }
}

// Real-time validation
document.getElementById("campaignName").addEventListener("input", validateForm);
document.getElementById("brandVoice").addEventListener("input", validateForm);

// Create new campaign with server integration
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  const name = document.getElementById("campaignName").value.trim();
  const emotion = document.querySelector(".emotion-option.active").dataset.emotion;
  const platform = document.querySelector(".platform-option.active").dataset.platform;
  const voice = document.getElementById("brandVoice").value.trim();

  // Create session object
  const campaignData = { 
    name, 
    emotion, 
    platform, 
    voice, 
    messages: [],
    created: new Date().toLocaleDateString(),
    status: 'active'
  };
  
  // Show loading state
  launchBtn.innerHTML = `
    <svg class="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
    </svg>
    Saving...
  `;
  
  try {
    // Save to server
    const savedCampaign = await saveCampaign(campaignData);
    
    if (savedCampaign) {
      // Add welcome message
      savedCampaign.messages.push({
        sender: "ai",
        text: `🎯 Campaign "${name}" launched successfully! I'm ready to help you create ${emotion.toLowerCase()} content for ${platform}. 

Try asking me:
• "Generate video prompt" - Create AI-powered video prompts
• "Generate content ideas" - Get creative content suggestions  
• "Create video" - Generate actual videos using AI
• Or just chat about your campaign needs!`,
        timestamp: new Date().toLocaleTimeString()
      });
      
      sessions.unshift(savedCampaign);
      setActiveSession(savedCampaign.id);
      renderSessions();
      
      // Success animation
      launchBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 6 9 17l-5-5"/>
        </svg>
        Campaign Created!
      `;
      
      showNotification('Campaign created successfully!', 'success');
    }
  } catch (error) {
    console.error('Failed to create campaign:', error);
    showNotification('Failed to create campaign', 'error');
    
    launchBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M6 18L18 6M6 6l12 12"/>
      </svg>
      Failed - Try Again
    `;
  }
  
  // Reset form with animation
  form.reset();
  emotionOptions.forEach(o => o.classList.remove("active"));
  platformOptions.forEach(o => o.classList.remove("active"));
  validateForm();
  
  // Reset button text after delay
  setTimeout(() => {
    launchBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/>
        <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>
        <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/>
        <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>
      </svg>
      Launch AI Assistant
    `;
  }, 2000);
});

// Enhanced session rendering
function renderSessions() {
  sessionList.innerHTML = "";
  
  if (sessions.length === 0) {
    sessionList.innerHTML = `
      <div class="no-sessions">
        <p>No campaigns yet. Create your first campaign above!</p>
      </div>
    `;
    return;
  }
  
  sessions.forEach(s => {
    const div = document.createElement("div");
    div.className = "session-item" + (s.id === activeSession ? " active" : "");
    div.innerHTML = `
      <div class="session-info">
        <h4>${s.name}</h4>
        <div class="session-meta">
          <span class="platform-badge ${s.platform.toLowerCase()}">${s.platform}</span>
          <span class="emotion-badge">${s.emotion}</span>
        </div>
        <div class="session-stats">
          <span>${s.messages.length} messages</span>
          <span>${s.created}</span>
        </div>
      </div>
    `;
    
    div.addEventListener("click", () => {
      setActiveSession(s.id);
    });
    
    sessionList.appendChild(div);
  });
}

// Enhanced session management
function setActiveSession(id) {
  activeSession = id;
  const session = sessions.find(s => s.id === id);
  
  if (session) {
    chatTitle.textContent = session.name;
    chatSubtitle.textContent = `${session.emotion} campaign for ${session.platform}`;
  }
  
  renderSessions();
  renderMessages();
}

// Enhanced message rendering with video support
function renderMessages() {
  chatMessages.innerHTML = "";
  const session = sessions.find(s => s.id === activeSession);
  
  if (!session) {
    chatMessages.innerHTML = `
      <div class="welcome-screen">
        <h2>Welcome to CulturePulse</h2>
        <h3>for Al Fardan Exchange</h3>
        <p>Create emotionally adaptive campaigns that connect with your global audience across cultures and platforms.</p>
        <div class="welcome-features">
          <span class="feature-tag">🌍 Multi-Cultural</span>
          <span class="feature-tag">🧠 AI-Powered Prompts</span>
          <span class="feature-tag">🎬 Video Generation</span>
        </div>
        <div class="server-status" id="serverStatus">
          <span class="status-indicator">🟢 Server Connected</span>
        </div>
      </div>
    `;
    return;
  }
  
  session.messages.forEach((m, index) => {
    const div = document.createElement("div");
    div.className = `message ${m.sender}`;
    
    let messageContent = m.text;
    
    // Add video preview if available
    if (m.videoUrl) {
      messageContent += `
        <div class="video-preview">
          <video controls width="300" height="200">
            <source src="${m.videoUrl}" type="video/mp4">
            Your browser does not support the video tag.
          </video>
          ${m.thumbnailUrl ? `<img src="${m.thumbnailUrl}" alt="Video thumbnail" style="display:none;">` : ''}
        </div>
      `;
    }
    
    div.innerHTML = `
      <div class="message-content">
        ${messageContent}
      </div>
      ${m.timestamp ? `<div class="message-time">${m.timestamp}</div>` : ''}
    `;
    
    // Add animation delay
    div.style.animationDelay = `${index * 0.1}s`;
    chatMessages.appendChild(div);
  });
  
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Enhanced message sending with AI integration
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", e => {
  if (e.key === "Enter" && !e.shiftKey) { 
    e.preventDefault(); 
    sendMessage(); 
  }
});

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text || !activeSession) return;
  
  const session = sessions.find(s => s.id === activeSession);
  if (!session) return;
  
  // Add user message
  session.messages.push({ 
    sender: "user", 
    text,
    timestamp: new Date().toLocaleTimeString()
  });
  
  userInput.value = "";
  renderMessages();
  
  // Generate AI reply using server
  const reply = await generateAIReply(text, {
    id: session.id,
    name: session.name,
    emotion: session.emotion,
    platform: session.platform,
    voice: session.voice
  });
  
  // Add AI reply
  session.messages.push({ 
    sender: "ai", 
    text: reply,
    timestamp: new Date().toLocaleTimeString()
  });
  
  renderMessages();
  renderSessions(); // Update message count
}

// Typing indicator functions
function showTypingIndicator() {
  const indicator = document.createElement("div");
  indicator.className = "message ai typing-indicator";
  indicator.id = "typing";
  indicator.innerHTML = `
    <div class="typing-dots">
      <span></span>
      <span></span>
      <span></span>
    </div>
  `;
  chatMessages.appendChild(indicator);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideTypingIndicator() {
  const indicator = document.getElementById("typing");
  if (indicator) {
    indicator.remove();
  }
}

// New chat button
newChatBtn.addEventListener("click", () => {
  activeSession = null;
  chatTitle.textContent = "AI Marketing Assistant";
  chatSubtitle.textContent = "Emotionally Adaptive Campaign Generator";
  renderMessages();
  renderSessions();
});

// Edit campaign button
editCampaignBtn.addEventListener("click", () => {
  const session = sessions.find(s => s.id === activeSession);
  if (!session) return;
  
  // Pre-fill form with current campaign data
  document.getElementById("campaignName").value = session.name;
  document.getElementById("brandVoice").value = session.voice;
  
  // Select current emotion and platform
  emotionOptions.forEach(opt => {
    opt.classList.remove("active");
    if (opt.dataset.emotion === session.emotion) {
      opt.classList.add("active");
    }
  });
  
  platformOptions.forEach(opt => {
    opt.classList.remove("active");
    if (opt.dataset.platform === session.platform) {
      opt.classList.add("active");
    }
  });
  
  validateForm();
  showNotification(`Editing "${session.name}" campaign`, 'info');
});

// Auto-save functionality
setInterval(async () => {
  if (sessions.length > 0) {
    try {
      // In a real app, you might want to save session messages too
      console.log('Auto-save: Managing', sessions.length, 'campaigns');
    } catch (error) {
      console.error('Auto-save failed:', error);
    }
  }
}, 30000);

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    sendMessage();
  }
  
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    newChatBtn.click();
  }
  
  if ((e.ctrlKey || e.metaKey) && e.key === 'e' && activeSession) {
    e.preventDefault();
    editCampaignBtn.click();
  }
});

// Export functions for potential module use
window.CulturePulse = {
  createCampaign: async (name, emotion, platform, voice) => {
    const campaign = await saveCampaign({ name, emotion, platform, voice, messages: [], created: new Date().toLocaleDateString(), status: 'active' });
    if (campaign) {
      sessions.unshift(campaign);
      setActiveSession(campaign.id);
      renderSessions();
    }
    return campaign;
  },
  
  getSessions: () => sessions,
  
  getActiveSession: () => sessions.find(s => s.id === activeSession),
  
  addMessage: (text, sender = 'user') => {
    const session = sessions.find(s => s.id === activeSession);
    if (session) {
      session.messages.push({
        sender,
        text,
        timestamp: new Date().toLocaleTimeString()
      });
      renderMessages();
    }
  },
  
  generateAIContent: async (prompt, type = 'video_prompt') => {
    const session = sessions.find(s => s.id === activeSession);
    if (session) {
      return await generateAIReply(prompt, session);
    }
    return null;
  }
};