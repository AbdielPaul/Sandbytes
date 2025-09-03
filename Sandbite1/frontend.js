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

// Initialize
document.addEventListener('DOMContentLoaded', function() {
  validateForm();
  renderSessions();
});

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

// Create new campaign with enhanced feedback
form.addEventListener("submit", e => {
  e.preventDefault();
  
  const name = document.getElementById("campaignName").value.trim();
  const emotion = document.querySelector(".emotion-option.active").dataset.emotion;
  const platform = document.querySelector(".platform-option.active").dataset.platform;
  const voice = document.getElementById("brandVoice").value.trim();

  // Create session with enhanced data
  const session = { 
    id: Date.now(), 
    name, 
    emotion, 
    platform, 
    voice, 
    messages: [],
    created: new Date().toLocaleDateString(),
    status: 'active'
  };
  
  // Add welcome message for new campaign
  session.messages.push({
    sender: "ai",
    text: `🎯 Campaign "${name}" launched successfully! I'm ready to help you create ${emotion.toLowerCase()} content for ${platform}. What type of campaign content would you like to generate?`,
    timestamp: new Date().toLocaleTimeString()
  });
  
  sessions.unshift(session); // Add to beginning
  setActiveSession(session.id);
  renderSessions();
  
  // Reset form with animation
  form.reset();
  emotionOptions.forEach(o => o.classList.remove("active"));
  platformOptions.forEach(o => o.classList.remove("active"));
  validateForm();
  
  // Success animation
  launchBtn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M20 6 9 17l-5-5"/>
    </svg>
    Campaign Created!
  `;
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

// Enhanced message rendering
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
          <span class="feature-tag">💝 Emotionally Intelligent</span>
          <span class="feature-tag">🚀 AI-Powered</span>
        </div>
      </div>
    `;
    return;
  }
  
  session.messages.forEach((m, index) => {
    const div = document.createElement("div");
    div.className = `message ${m.sender}`;
    div.innerHTML = `
      <div class="message-content">
        ${m.text}
      </div>
      ${m.timestamp ? `<div class="message-time">${m.timestamp}</div>` : ''}
    `;
    
    // Add animation delay
    div.style.animationDelay = `${index * 0.1}s`;
    chatMessages.appendChild(div);
  });
  
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Enhanced message sending
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", e => {
  if (e.key === "Enter" && !e.shiftKey) { 
    e.preventDefault(); 
    sendMessage(); 
  }
});

function sendMessage() {
  const text = userInput.value.trim();
  if (!text || !activeSession) return;
  
  const session = sessions.find(s => s.id === activeSession);
  
  // Add user message
  session.messages.push({ 
    sender: "user", 
    text,
    timestamp: new Date().toLocaleTimeString()
  });
  
  userInput.value = "";
  renderMessages();
  
  // Show typing indicator
  showTypingIndicator();
  
  // Generate AI reply with delay
  setTimeout(() => {
    hideTypingIndicator();
    const reply = generateAIReply(text, session);
    session.messages.push({ 
      sender: "ai", 
      text: reply,
      timestamp: new Date().toLocaleTimeString()
    });
    renderMessages();
    renderSessions(); // Update message count
  }, 1500 + Math.random() * 1000); // Random delay for realism
}

// Typing indicator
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

// Enhanced AI reply generation
function generateAIReply(input, session) {
  const responses = {
    Instagram: {
      Empowered: [
        "💪 Let's create content that shows Al Fardan customers taking control of their financial future! I suggest: 'Your dreams don't have borders. Neither do we.' with imagery of diverse professionals achieving success.",
        "🎯 For an empowering Instagram campaign, try: 'Every transfer is a step closer to your goals' - featuring real customer success stories from different cultures.",
        "✨ Perfect! For empowered content: 'From Dubai to Manila, your money moves with purpose' - showcasing the strength of multicultural connections."
      ],
      Hopeful: [
        "🌅 Beautiful! Let's craft hopeful content: 'Tomorrow starts with today's smart choices' - featuring sunrise imagery with families planning their future.",
        "💫 For hopeful Instagram posts: 'Every remittance carries hope across oceans' - showing the emotional journey of sending money home.",
        "🌈 Great direction! Try: 'Bridge distances, build dreams' - showcasing how Al Fardan connects hopes across continents."
      ]
    },
    LinkedIn: {
      Professional: [
        "💼 Excellent for LinkedIn! Professional approach: 'Al Fardan Exchange: Where financial expertise meets cultural understanding' - targeting business professionals.",
        "📊 For LinkedIn professional content: 'Trusted by professionals worldwide for seamless international transfers' - featuring testimonials from business clients.",
        "🎯 Perfect professional angle: 'Your business deserves a remittance partner that understands global markets' - showcasing B2B services."
      ],
      Trust: [
        "🤝 Trust-building for LinkedIn: 'Since 1971, we've been the trusted bridge between your aspirations and achievements' - highlighting company heritage.",
        "🔒 Strong trust message: 'Security, reliability, and transparency in every transaction' - perfect for professional audience.",
        "✅ Excellent! Try: 'When professionals choose Al Fardan, they choose peace of mind' - building institutional trust."
      ]
    }
  };

  // Get appropriate responses or fallback
  const platformResponses = responses[session.platform] || {};
  const emotionResponses = platformResponses[session.emotion] || [];
  
  if (emotionResponses.length > 0) {
    return emotionResponses[Math.floor(Math.random() * emotionResponses.length)];
  }
  
  // Fallback response
  return `✅ [${session.platform}] Great input! For your "${session.emotion}" campaign "${session.name}", here's my suggestion: Focus on how Al Fardan Exchange connects cultures through trust and reliability. Your brand voice should emphasize "${session.voice}" while appealing to ${session.emotion.toLowerCase()} emotions. Would you like me to generate specific copy or visual concepts?`;
}

// New chat button
newChatBtn.addEventListener("click", () => {
  // Clear active session to show config panel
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
  
  // Show edit notification
  const notification = document.createElement("div");
  notification.className = "edit-notification";
  notification.innerHTML = `
    <div class="notification-content">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
        <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
      </svg>
      <span>Editing "${session.name}" campaign</span>
    </div>
  `;
  
  document.querySelector('.config-panel').insertBefore(notification, form);
  
  // Remove notification after 3 seconds
  setTimeout(() => {
    notification.remove();
  }, 3000);
});

// Enhanced form submission for editing
const originalFormHandler = form.onsubmit;
form.addEventListener("submit", function(e) {
  e.preventDefault();
  
  const name = document.getElementById("campaignName").value.trim();
  const emotion = document.querySelector(".emotion-option.active").dataset.emotion;
  const platform = document.querySelector(".platform-option.active").dataset.platform;
  const voice = document.getElementById("brandVoice").value.trim();
  
  // Check if we're editing an existing campaign
  const existingSession = sessions.find(s => s.id === activeSession);
  
  if (existingSession) {
    // Update existing campaign
    existingSession.name = name;
    existingSession.emotion = emotion;
    existingSession.platform = platform;
    existingSession.voice = voice;
    
    // Add update message
    existingSession.messages.push({
      sender: "ai",
      text: `🔄 Campaign updated successfully! I've adjusted the ${emotion.toLowerCase()} tone for ${platform}. How can I help you create new content with these updated parameters?`,
      timestamp: new Date().toLocaleTimeString()
    });
    
    setActiveSession(existingSession.id);
    
    // Success feedback
    launchBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M20 6 9 17l-5-5"/>
      </svg>
      Campaign Updated!
    `;
  } else {
    // Create new campaign (original functionality)
    const session = { 
      id: Date.now(), 
      name, 
      emotion, 
      platform, 
      voice, 
      messages: [],
      created: new Date().toLocaleDateString(),
      status: 'active'
    };
    
    session.messages.push({
      sender: "ai",
      text: `🎯 Campaign "${name}" launched successfully! I'm ready to help you create ${emotion.toLowerCase()} content for ${platform}. What type of campaign content would you like to generate?`,
      timestamp: new Date().toLocaleTimeString()
    });
    
    sessions.unshift(session);
    setActiveSession(session.id);
    
    launchBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M20 6 9 17l-5-5"/>
      </svg>
      Campaign Created!
    `;
  }
  
  renderSessions();
  
  // Reset form
  form.reset();
  emotionOptions.forEach(o => o.classList.remove("active"));
  platformOptions.forEach(o => o.classList.remove("active"));
  validateForm();
  
  // Reset button text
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

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
  // Ctrl/Cmd + Enter to send message
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    sendMessage();
  }
  
  // Ctrl/Cmd + N for new campaign
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    newChatBtn.click();
  }
  
  // Ctrl/Cmd + E for edit campaign
  if ((e.ctrlKey || e.metaKey) && e.key === 'e' && activeSession) {
    e.preventDefault();
    editCampaignBtn.click();
  }
});

// Auto-save functionality (simulate)
setInterval(() => {
  if (sessions.length > 0) {
    // In a real app, this would save to backend
    console.log('Auto-saving campaigns...', sessions.length, 'campaigns');
  }
}, 30000); // Auto-save every 30 seconds

// Welcome animation
function animateWelcome() {
  const welcomeScreen = document.querySelector('.welcome-screen');
  if (welcomeScreen) {
    welcomeScreen.style.opacity = '0';
    welcomeScreen.style.transform = 'translateY(20px)';
    
    setTimeout(() => {
      welcomeScreen.style.transition = 'all 0.8s ease';
      welcomeScreen.style.opacity = '1';
      welcomeScreen.style.transform = 'translateY(0)';
    }, 300);
  }
}

// Initialize welcome animation
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(animateWelcome, 500);
});

// Export functions for potential module use
window.CulturePulse = {
  createCampaign: (name, emotion, platform, voice) => {
    const session = { 
      id: Date.now(), 
      name, 
      emotion, 
      platform, 
      voice, 
      messages: [],
      created: new Date().toLocaleDateString(),
      status: 'active'
    };
    sessions.unshift(session);
    setActiveSession(session.id);
    renderSessions();
    return session;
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
  }
};