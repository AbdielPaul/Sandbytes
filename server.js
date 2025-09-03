const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static('public'));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ 
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Enhanced Qwen API Configuration with proper endpoints
const QWEN_API_CONFIG = {
  baseURL: process.env.QWEN_API_URL || 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
  apiKey: process.env.QWEN_API_KEY || 'your-qwen-api-key',
  model: process.env.QWEN_MODEL || 'qwen-turbo', // or qwen-plus, qwen-max, qwen2-72b-instruct
  timeout: 30000 // 30 seconds timeout
};

// Enhanced Alibaba Video Generation API Configuration
const VIDEO_API_CONFIG = {
  baseURL: process.env.ALIBABA_VIDEO_API_URL || 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
  apiKey: process.env.ALIBABA_VIDEO_API_KEY || process.env.QWEN_API_KEY || 'your-alibaba-video-api-key',
  model: process.env.VIDEO_MODEL || 'wanx-v1', // Alibaba's Wanx video generation model
  timeout: 300000 // 5 minutes timeout for video generation
};

// Store campaigns and video jobs in memory (use database in production)
let campaigns = [];
let videoJobs = [];

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log('Request body:', JSON.stringify(req.body, null, 2));
  }
  next();
});

// Enhanced prompt generation using Qwen with proper error handling
async function generatePromptWithQwen(campaignData, contentType = 'video') {
  try {
    console.log('Generating prompt with Qwen for:', campaignData.name);

    const systemPrompt = `You are a professional marketing campaign strategist specializing in creating compelling ${contentType} content prompts for Al Fardan Exchange, a leading financial services company in the UAE.

Your task is to generate detailed, creative prompts for ${contentType} content that:
1. Aligns with the "${campaignData.emotion}" emotional tone
2. Is optimized for ${campaignData.platform}
3. Reflects the brand voice: "${campaignData.voice}"
4. Incorporates multicultural elements relevant to Al Fardan's diverse customer base
5. ${contentType === 'video' ? 'Includes specific visual and audio elements for video production' : 'Provides engaging content ideas'}

Consider the target audience: professionals, expatriates, and families who need reliable money transfer services across different cultures and countries.

Brand Guidelines:
- Company: Al Fardan Exchange (established 1971)
- Services: Money transfer, currency exchange, financial services
- Values: Trust, reliability, cultural understanding, innovation
- Tone: Professional yet approachable, culturally sensitive
- Colors: Deep blue (#1e3a8a), Gold (#f59e0b), White (#ffffff)`;

    const userPrompt = `Create a compelling ${contentType} content prompt for:

Campaign Name: "${campaignData.name}"
Platform: ${campaignData.platform}
Emotional Tone: ${campaignData.emotion}
Brand Voice: ${campaignData.voice}
Content Description: ${campaignData.voice}

Please provide a comprehensive response with:
1. ${contentType === 'video' ? 'Detailed scene description' : 'Content concept overview'}
2. Visual elements (colors, imagery, people, locations)
3. ${contentType === 'video' ? 'Audio elements (music style, voiceover tone)' : 'Messaging strategy'}
4. Key messaging points and call-to-action
5. Cultural considerations for UAE/global audience
6. Technical specifications for ${campaignData.platform}
7. ${contentType === 'video' ? 'Shot composition and visual flow' : 'Content structure and format'}

Make it engaging, culturally sensitive, and aligned with Al Fardan's premium financial services brand.`;

    // Prepare request payload according to Qwen API format
    const requestPayload = {
      model: QWEN_API_CONFIG.model,
      input: {
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: userPrompt
          }
        ]
      },
      parameters: {
        max_tokens: 2000,
        temperature: 0.7,
        top_p: 0.8,
        repetition_penalty: 1.1,
        stop: []
      }
    };

    console.log('Making request to Qwen API...');
    
    const response = await axios.post(QWEN_API_CONFIG.baseURL, requestPayload, {
      headers: {
        'Authorization': `Bearer ${QWEN_API_CONFIG.apiKey}`,
        'Content-Type': 'application/json',
        'X-DashScope-Async': 'enable'
      },
      timeout: QWEN_API_CONFIG.timeout
    });

    console.log('Qwen API response status:', response.status);

    // Handle the response format from Qwen API
    if (response.data && response.data.output) {
      let generatedText;
      
      // Handle different response formats
      if (response.data.output.text) {
        generatedText = response.data.output.text;
      } else if (response.data.output.choices && response.data.output.choices[0]) {
        generatedText = response.data.output.choices[0].message?.content || response.data.output.choices[0].text;
      } else {
        throw new Error('Unexpected response format from Qwen API');
      }

      return {
        success: true,
        prompt: generatedText,
        metadata: {
          model: QWEN_API_CONFIG.model,
          tokens: response.data.usage || { total_tokens: 0 },
          timestamp: new Date().toISOString()
        }
      };
    } else {
      throw new Error('Invalid response format from Qwen API');
    }

  } catch (error) {
    console.error('Qwen API Error:', error.response?.data || error.message);
    
    // Enhanced error handling with specific error types
    let errorMessage = 'Using fallback prompt generation';
    if (error.code === 'ECONNREFUSED') {
      errorMessage = 'Connection refused - check API URL and network';
    } else if (error.response?.status === 401) {
      errorMessage = 'Authentication failed - check API key';
    } else if (error.response?.status === 429) {
      errorMessage = 'Rate limit exceeded - try again later';
    } else if (error.response?.status >= 500) {
      errorMessage = 'Server error - API temporarily unavailable';
    }
    
    // Fallback prompt generation
    const fallbackPrompt = generateFallbackPrompt(campaignData, contentType);
    return {
      success: false,
      prompt: fallbackPrompt,
      error: errorMessage,
      metadata: { 
        fallback: true,
        error: error.message,
        timestamp: new Date().toISOString()
      }
    };
  }
}

// Enhanced fallback prompt generation
function generateFallbackPrompt(campaignData, contentType) {
  const emotionStyles = {
    Empowered: {
      visual: "bold colors, confident people, upward motion, success imagery, power poses",
      audio: "uplifting, motivational background music with strong beats",
      message: "take control, achieve dreams, break barriers, empower your future",
      tone: "confident and inspiring"
    },
    Hopeful: {
      visual: "warm lighting, sunrise/sunset, families, bridges connecting places, soft gradients",
      audio: "gentle, inspiring instrumental music with emotional crescendos",
      message: "connecting hearts, building futures, bridging distances, tomorrow starts today",
      tone: "optimistic and heartwarming"
    },
    Professional: {
      visual: "clean corporate aesthetics, business professionals, modern offices, sophisticated layouts",
      audio: "sophisticated, corporate background music, professional voiceover",
      message: "trusted expertise, reliable service, professional excellence, business solutions",
      tone: "authoritative yet approachable"
    },
    Trust: {
      visual: "handshakes, secure imagery, testimonials, heritage elements, stability symbols",
      audio: "reassuring, stable musical tones, trustworthy narrator voice",
      message: "reliability, security, decades of service, your trusted partner",
      tone: "reassuring and dependable"
    },
    Excited: {
      visual: "vibrant colors, dynamic movement, celebrations, energy bursts, fast cuts",
      audio: "energetic, upbeat music with dynamic rhythms",
      message: "exciting opportunities, dynamic solutions, energy and enthusiasm",
      tone: "enthusiastic and dynamic"
    },
    Caring: {
      visual: "warm colors, families, helping hands, gentle interactions, emotional moments",
      audio: "soft, caring melodies with emotional undertones",
      message: "we care about you, supporting your journey, compassionate service",
      tone: "nurturing and supportive"
    }
  };

  const platformSpecs = {
    Instagram: {
      format: "9:16 vertical video, 15-60 seconds",
      style: "vibrant, engaging, mobile-first design with strong visual hooks",
      features: "Stories integration, Reels optimization, hashtag strategy"
    },
    LinkedIn: {
      format: "16:9 horizontal video, 30-90 seconds",
      style: "professional, informative, B2B focused with thought leadership angle",
      features: "Professional networking, industry insights, testimonials"
    },
    Facebook: {
      format: "1:1 square or 16:9, 15-120 seconds",
      style: "community-focused, storytelling approach with emotional connection",
      features: "Community building, shareability, broad demographic appeal"
    },
    TikTok: {
      format: "9:16 vertical video, 15-30 seconds",
      style: "trendy, creative, viral-potential with quick engagement",
      features: "Trend integration, creative transitions, youth appeal"
    },
    Twitter: {
      format: "16:9 or 1:1, 30-60 seconds",
      style: "concise, news-worthy, conversation-starting content",
      features: "Real-time engagement, thread potential, news integration"
    },
    WeChat: {
      format: "1:1 square, 30-60 seconds",
      style: "culturally adapted, community-focused, family-oriented",
      features: "Cultural sensitivity, family values, community trust"
    }
  };

  const style = emotionStyles[campaignData.emotion] || emotionStyles.Professional;
  const specs = platformSpecs[campaignData.platform] || platformSpecs.LinkedIn;

  return `
🎬 ${contentType.toUpperCase()} CONTENT PROMPT for Al Fardan Exchange

Campaign: "${campaignData.name}"
Platform: ${campaignData.platform}
Emotional Tone: ${campaignData.emotion}
Generated: ${new Date().toLocaleString()}

CONCEPT OVERVIEW:
Create a ${specs.format} ${contentType} showcasing Al Fardan Exchange's services with ${style.tone} approach. Feature diverse customers representing the multicultural UAE market, including professionals, families, and entrepreneurs from various backgrounds.

VISUAL ELEMENTS:
• Color Palette: Al Fardan brand colors (deep blue #1e3a8a, gold #f59e0b, white #ffffff)
• Visual Style: ${style.visual}
• People: Diverse cast representing different nationalities and professions
• Locations: Modern UAE settings, international destinations, Al Fardan branches
• Graphics: Clean, professional overlays with currency symbols and transfer animations
• Typography: Modern, readable fonts with multilingual considerations

AUDIO ELEMENTS:
• Music: ${style.audio}
• Voiceover: ${style.tone} tone with cultural sensitivity
• Sound Effects: Subtle notification sounds for transfers, ambient professional sounds
• Language: Primary English with consideration for Arabic/multilingual subtitles

KEY MESSAGING POINTS:
• Primary Message: ${style.message}
• Brand Promise: "Connecting your world with trust and expertise since 1971"
• Value Proposition: Secure, fast, and culturally understanding financial services
• Call-to-Action: "Experience the Al Fardan difference today"
• Supporting Points: Heritage, security, cultural understanding, global reach

CULTURAL CONSIDERATIONS:
• Respectful representation of different cultures and traditions
• Universal symbols of success, family, and financial security
• Appropriate dress codes and cultural sensitivities for UAE market
• Multiple language subtitle considerations (Arabic, English, Hindi, Tagalog)
• Religious and cultural holiday awareness

PLATFORM-SPECIFIC OPTIMIZATIONS:
• Format: ${specs.format}
• Style Approach: ${specs.style}
• Key Features: ${specs.features}
• Engagement Strategy: ${campaignData.platform}-specific best practices
• Hashtags: Relevant trending and branded hashtags
• Posting Time: Optimal timing for ${campaignData.platform} audience

TECHNICAL SPECIFICATIONS:
• Video Quality: 4K production ready, mobile-optimized
• Audio Quality: Professional mixing with clear voiceover
• Duration: Optimized for ${campaignData.platform} engagement algorithms
• File Formats: Platform-specific export requirements
• Captions: Required for accessibility and silent viewing
• Branding: Consistent logo placement and brand integration

CAMPAIGN INTEGRATION:
• Cross-platform adaptation potential
• Brand consistency across all touchpoints
• Measurement and analytics considerations
• A/B testing variations for optimization

---
Note: This prompt was generated using fallback content. For enhanced AI-generated prompts with deeper personalization and current market insights, please configure your Qwen API credentials.
`;
}

// Enhanced video generation using Alibaba's Wanx API
async function generateVideoWithAlibaba(prompt, campaignData) {
  try {
    console.log('Starting video generation for campaign:', campaignData.name);

    // Create video generation job entry
    const videoJob = {
      id: Date.now().toString(),
      campaignId: campaignData.id,
      prompt: prompt,
      status: 'initializing',
      createdAt: new Date(),
      platform: campaignData.platform,
      emotion: campaignData.emotion,
      progress: 0
    };

    // Add to jobs queue
    videoJobs.push(videoJob);

    // Prepare video generation request
    const videoPrompt = `Create a professional marketing video for Al Fardan Exchange with the following specifications:

${prompt}

Additional requirements:
- High-quality production values
- Professional lighting and composition
- Clear audio with background music
- Al Fardan Exchange branding integration
- Duration: ${campaignData.platform === 'Instagram' || campaignData.platform === 'TikTok' ? '30 seconds' : '60 seconds'}
- Aspect ratio: ${campaignData.platform === 'Instagram' || campaignData.platform === 'TikTok' ? 'vertical (9:16)' : 'horizontal (16:9)'}`;

    const requestPayload = {
      model: VIDEO_API_CONFIG.model,
      input: {
        text: videoPrompt,
        style: campaignData.emotion.toLowerCase(),
        size: campaignData.platform === 'Instagram' || campaignData.platform === 'TikTok' ? '576x1024' : '1024x576',
        n: 1
      },
      parameters: {
        style: campaignData.emotion.toLowerCase(),
        quality: 'high',
        frame_rate: 30,
        duration: campaignData.platform === 'Instagram' || campaignData.platform === 'TikTok' ? 30 : 60
      }
    };

    console.log('Making request to Alibaba Video API...');

    // Update job status
    videoJob.status = 'submitted';
    videoJob.progress = 10;

    const response = await axios.post(VIDEO_API_CONFIG.baseURL, requestPayload, {
      headers: {
        'Authorization': `Bearer ${VIDEO_API_CONFIG.apiKey}`,
        'Content-Type': 'application/json',
        'X-DashScope-Async': 'enable'
      },
      timeout: VIDEO_API_CONFIG.timeout
    });

    console.log('Video API response status:', response.status);

    // Handle response based on Alibaba API format
    if (response.data && response.data.output) {
      // Update job with API response
      videoJob.status = 'processing';
      videoJob.apiJobId = response.data.output.task_id || response.data.task_id;
      videoJob.estimatedCompletion = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes estimate
      videoJob.progress = 25;

      // Start polling for completion (simulate for now)
      setTimeout(() => {
        simulateVideoCompletion(videoJob);
      }, 3000); // Simulate 3 second processing

      return {
        success: true,
        jobId: videoJob.id,
        estimatedTime: '3-5 minutes',
        status: 'processing',
        progress: videoJob.progress
      };
    } else {
      throw new Error('Invalid response from video generation API');
    }

  } catch (error) {
    console.error('Video Generation Error:', error.response?.data || error.message);
    
    // Update job status to failed
    const job = videoJobs.find(j => j.campaignId === campaignData.id);
    if (job) {
      job.status = 'failed';
      job.error = error.response?.data?.message || error.message;
      job.progress = 0;
    }

    return {
      success: false,
      error: 'Video generation failed',
      details: error.response?.data?.message || error.message
    };
  }
}

// Simulate video completion (replace with actual polling in production)
function simulateVideoCompletion(videoJob) {
  // Simulate processing stages
  const stages = [
    { progress: 40, message: 'Analyzing prompt and generating storyboard...' },
    { progress: 60, message: 'Rendering video scenes...' },
    { progress: 80, message: 'Adding audio and effects...' },
    { progress: 95, message: 'Finalizing and encoding...' },
    { progress: 100, message: 'Video generation completed!' }
  ];

  let currentStage = 0;
  
  const updateProgress = () => {
    if (currentStage < stages.length) {
      const stage = stages[currentStage];
      videoJob.progress = stage.progress;
      videoJob.statusMessage = stage.message;
      
      if (stage.progress === 100) {
        videoJob.status = 'completed';
        videoJob.videoUrl = `https://cdn.alfardan.ae/videos/${videoJob.id}.mp4`;
        videoJob.thumbnailUrl = `https://cdn.alfardan.ae/thumbnails/${videoJob.id}.jpg`;
        videoJob.completedAt = new Date();
        videoJob.duration = videoJob.platform === 'Instagram' || videoJob.platform === 'TikTok' ? 30 : 60;
        videoJob.fileSize = '12.5 MB';
      } else {
        currentStage++;
        setTimeout(updateProgress, 1000 + Math.random() * 2000); // 1-3 seconds per stage
      }
    }
  };
  
  updateProgress();
}

// API Routes

// Enhanced generate reply endpoint with comprehensive error handling
app.post('/api/generate-reply', async (req, res) => {
  try {
    console.log('Generate reply request received');
    const { input, campaignData, requestType } = req.body;

    // Validate input
    if (!input || !campaignData) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: input and campaignData'
      });
    }

    let response = {};

    if (requestType === 'video_prompt' || input.toLowerCase().includes('video prompt')) {
      console.log('Generating video prompt...');
      // Generate video prompt using Qwen
      const promptResult = await generatePromptWithQwen(campaignData, 'video');
      
      response = {
        text: `🎬 I've generated a comprehensive video prompt for your "${campaignData.name}" campaign!\n\n${promptResult.prompt}`,
        type: 'video_prompt',
        prompt: promptResult.prompt,
        metadata: promptResult.metadata
      };

      // If user wants to generate video, start the process
      if (input.toLowerCase().includes('generate video') || input.toLowerCase().includes('create video')) {
        console.log('Starting video generation...');
        const videoResult = await generateVideoWithAlibaba(promptResult.prompt, campaignData);
        
        if (videoResult.success) {
          response.text += `\n\n🚀 Video generation started! Job ID: ${videoResult.jobId}\nEstimated completion: ${videoResult.estimatedTime}\nProgress: ${videoResult.progress}%`;
          response.videoJob = videoResult;
        } else {
          response.text += `\n\n❌ Video generation failed: ${videoResult.error}`;
        }
      }

    } else if (requestType === 'content_ideas') {
      console.log('Generating content ideas...');
      // Generate content ideas using Qwen
      const promptResult = await generatePromptWithQwen(campaignData, 'content_ideas');
      
      response = {
        text: `💡 Here are some creative content ideas for your ${campaignData.emotion} ${campaignData.platform} campaign:\n\n${promptResult.prompt}`,
        type: 'content_ideas',
        ideas: promptResult.prompt,
        metadata: promptResult.metadata
      };

    } else {
      // Enhanced default reply generation
      console.log('Generating standard reply...');
      const promptResult = await generatePromptWithQwen(campaignData, 'marketing_response');
      
      if (promptResult.success) {
        response = {
          text: promptResult.prompt,
          type: 'ai_generated_reply',
          metadata: promptResult.metadata
        };
      } else {
        // Fallback to predefined responses
        const replies = {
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
            ],
            Professional: [
              "💼 Professional Instagram approach: 'Al Fardan Exchange: Where financial expertise meets personal care' - targeting young professionals.",
              "📊 For professional content: 'Smart money moves for the modern professional' - featuring testimonials from business clients.",
              "🎯 Perfect professional angle: 'Your success story starts with smart financial choices' - showcasing career-focused services."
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

        const platformReplies = replies[campaignData.platform] || {};
        const emotionReplies = platformReplies[campaignData.emotion] || [];
        
        if (emotionReplies.length > 0) {
          response.text = emotionReplies[Math.floor(Math.random() * emotionReplies.length)];
        } else {
          response.text = `✅ [${campaignData.platform}] Great input! For your "${campaignData.emotion}" campaign "${campaignData.name}", here's my suggestion: Focus on how Al Fardan Exchange connects cultures through trust and reliability. Your brand voice should emphasize "${campaignData.voice}" while appealing to ${campaignData.emotion.toLowerCase()} emotions. Would you like me to generate specific copy or visual concepts?`;
        }

        response.type = 'fallback_reply';
      }
    }

    response.text += `\n\n💡 Try asking: "Generate video prompt", "Create content ideas", "Generate video", or describe your specific campaign needs!`;

    res.json({ success: true, response });

  } catch (error) {
    console.error('Generate Reply Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate reply',
      details: error.message
    });
  }
});

// Enhanced video status endpoint
app.get('/api/video-status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = videoJobs.find(j => j.id === jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // In production, you would poll the actual API here
    // For now, we're using the simulated completion

    res.json({
      success: true,
      job: {
        id: job.id,
        status: job.status,
        progress: job.progress || 0,
        statusMessage: job.statusMessage,
        videoUrl: job.videoUrl,
        thumbnailUrl: job.thumbnailUrl,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        duration: job.duration,
        fileSize: job.fileSize,
        error: job.error
      }
    });

  } catch (error) {
    console.error('Video Status Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check video status'
    });
  }
});

// Get all video jobs for a campaign
app.get('/api/videos/:campaignId', (req, res) => {
  try {
    const { campaignId } = req.params;
    const jobs = videoJobs.filter(j => j.campaignId === parseInt(campaignId));
    
    res.json({
      success: true,
      videos: jobs.map(job => ({
        id: job.id,
        status: job.status,
        progress: job.progress || 0,
        videoUrl: job.videoUrl,
        thumbnailUrl: job.thumbnailUrl,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        duration: job.duration,
        fileSize: job.fileSize
      }))
    });

  } catch (error) {
    console.error('Get Videos Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch videos'
    });
  }
});

// Enhanced campaign management
app.post('/api/campaigns', (req, res) => {
  try {
    const campaign = {
      ...req.body,
      id: Date.now(),
      created: new Date().toISOString(),
      status: 'active',
      messages: req.body.messages || []
    };
    
    campaigns.push(campaign);
    console.log(`Campaign created: ${campaign.name} (ID: ${campaign.id})`);
    
    res.json({
      success: true,
      campaign
    });

  } catch (error) {
    console.error('Save Campaign Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save campaign'
    });
  }
});

// Get all campaigns
app.get('/api/campaigns', (req, res) => {
  try {
    res.json({
      success: true,
      campaigns: campaigns.map(c => ({
        ...c,
        messageCount: c.messages ? c.messages.length : 0
      }))
    });

  } catch (error) {
    console.error('Get Campaigns Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch campaigns'
    });
  }
});

// Enhanced health check with API status
app.get('/api/health', async (req, res) => {
  const health = {
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    server: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version
    },
    services: {
      qwen: {
        configured: QWEN_API_CONFIG.apiKey !== 'your-qwen-api-key',
        status: 'unknown'
      },
      video: {
        configured: VIDEO_API_CONFIG.apiKey !== 'your-alibaba-video-api-key',
        status: 'unknown'
      }
    },
    data: {
      campaigns: campaigns.length,
      videoJobs: videoJobs.length
    }
  };

  // Test API connectivity (optional, uncomment if you want to test on health check)
  /*
  try {
    if (health.services.qwen.configured) {
      const testResponse = await axios.get(QWEN_API_CONFIG.baseURL.replace('/generation', '/models'), {
        headers: { 'Authorization': `Bearer ${QWEN_API_CONFIG.apiKey}` },
        timeout: 5000
      });
      health.services.qwen.status = 'connected';
    }
  } catch (error) {
    health.services.qwen.status = 'error';
    health.services.qwen.error = error.message;
  }
  */

  res.json(health);
});

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server Error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 CulturePulse Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🌐 Web interface: http://localhost:${PORT}`);
  
  // Log configuration status
  console.log('\n📋 Configuration Status:');
  if (!QWEN_API_CONFIG.apiKey || QWEN_API_CONFIG.apiKey === 'your-qwen-api-key') {
    console.log('⚠️  Qwen API key not configured. Set QWEN_API_KEY environment variable.');
    console.log('   Get your API key from: https://dashscope.aliyuncs.com/');
  } else {
    console.log('✅ Qwen API configured');
  }
  
  if (!VIDEO_API_CONFIG.apiKey || VIDEO_API_CONFIG.apiKey === 'your-alibaba-video-api-key') {
    console.log('⚠️  Alibaba Video API key not configured. Set ALIBABA_VIDEO_API_KEY environment variable.');
    console.log('   Or it will use the same key as QWEN_API_KEY');
  } else {
    console.log('✅ Video API configured');
  }

  console.log('\n🔧 Environment Variables to Set:');
  console.log('   QWEN_API_KEY=your-qwen-api-key');
  console.log('   ALIBABA_VIDEO_API_KEY=your-video-api-key (optional, defaults to QWEN_API_KEY)');
  console.log('   QWEN_MODEL=qwen-turbo (optional, default)');
  console.log('   VIDEO_MODEL=wanx-v1 (optional, default)');
});

module.exports = app;