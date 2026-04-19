console.log("LinkedIn content script loaded");

// --- Data ---

const STOPWORDS = new Set([
  "i","me","my","myself","we","our","ours","ourselves",
  "you","your","yours","yourself","yourselves",
  "he","him","his","himself","she","her","hers","herself",
  "it","its","itself","they","them","their","theirs","themselves",
  "what","which","who","whom","this","that","these","those",
  "am","is","are","was","were","be","been","being",
  "have","has","had","having","do","does","did","doing",
  "a","an","the","and","but","if","or","because","as","until","while",
  "of","at","by","for","with","about","against","between",
  "into","through","during","before","after","above","below",
  "to","from","up","down","in","out","on","off","over","under",
  "again","further","then","once","here","there","when","where",
  "why","how","all","any","both","each","few","more","most",
  "other","some","such","no","nor","not","only","own","same",
  "so","than","too","very","can","will","just","should","now",
  "also","using","used","use","via","per","within","without",
  "among","amongst","throughout","wherein","whereby","whereas"
]);

const DOMAIN_STOPWORDS = new Set([
  "experience","requirement","responsibility","role","job",
  "candidate","team","work","skills","qualification"
]);

const WORD_MAP = {
  "fast api": "fastapi",
  "node js": "nodejs",
  "postgre": "postgresql",
  "postgress": "postgresql",
  "ml": "machinelearning",
  "dl": "deeplearning",
  "genai": "generativeai",
  "ci/cd": "cicd",
  "api gateway": "apigateway",
  "vector database": "vectordatabase"
};

const SKILL_SET = new Set([
  "python","java","golang","nodejs","c#","ruby","php","r","typescript","javascript",
  "django","flask","fastapi","spring","springboot","express","nestjs","laravel",
  "html","css","react","angular","vue","nextjs","nuxt",
  "tailwind","bootstrap","materialui","sass",
  "rest","graphql","grpc","websocket","api",
  "postgresql","mysql","mongodb","dynamodb","redis","cassandra","oracle",
  "pandas","numpy","scipy","airflow",
  "machinelearning","deeplearning","nlp","transformers","bert","gpt",
  "scikitlearn","xgboost","lightgbm","tensorflow","pytorch","keras",
  "langchain","langgraph","rag","embeddings","vector","vectordatabase",
  "faiss","pinecone","chromadb","bedrock","openai","huggingface",
  "opencv","yolov5","cnn",
  "aws","azure","gcp","lambda","ec2","s3","cloudwatch","apigateway",
  "docker","kubernetes","helm","terraform","jenkins","githubactions","cicd",
  "kafka","rabbitmq","sqs","pubsub","activemq",
  "pytest","unittest",
  "selenium","beautifulsoup","scrapy",
  "git","github","bitbucket",
  "postman","swagger","excel",
  "featureengineering","modelevaluation","hyperparameter","statistics",
  "microservices","distributed","systemdesign","eventdriven","architecture",
  "problem","debugging","testing"
]);

const HIGH_WEIGHT_PHRASES = [
  "must have", "experience in", "hands-on",
  "proficiency", "solid understanding", "work experience"
];

const LOW_WEIGHT_PHRASES = [
  "familiarity", "plus", "good to have", "advantage", "preferred"
];

const EXPERIENCE_PATTERNS = [
  /(\d+)\s*[-–]\s*(\d+)\s*years?/i,
  /(\d+)\s*to\s*(\d+)\s*years?/i,
  /(\d+)\+\s*years?/i,
  /minimum\s*(\d+)\s*years?/i,
  /at least\s*(\d+)\s*years?/i,
  /(\d+)\s*years?/i
];

const RESPONSIBILITY_ACTION_RE = /^(develop|build|design|implement|create|collaborate|work|optimize)/i;

const SKIP_LINE_PHRASES = ["we are looking", "you are", "candidate"];

// --- NLP Pipeline ---

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/['']/g, "'")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text) {
  const cleaned = normalizeText(text);
  const doc = nlp(cleaned);
  const tokens = doc.terms().out("array").map(t => t.toLowerCase());
  return tokens
    .filter(t => t && !STOPWORDS.has(t) && !DOMAIN_STOPWORDS.has(t))
    .map(t => WORD_MAP[t] || t);
}

function extractSkillsFromTokens(tokens) {
  return [...new Set(tokens.filter(t => SKILL_SET.has(t)))];
}

// --- Resume ---

function getResumeText() {
  return new Promise(resolve => {
    chrome.storage.local.get(["resumeText"], res => resolve(res.resumeText || ""));
  });
}

function extractResumeSkills(text) {
  if (!text) return [];
  return extractSkillsFromTokens(tokenize(text));
}

// --- Skill Weighting & Matching ---

function classifyWeight(line) {
  const lower = line.toLowerCase();
  if (HIGH_WEIGHT_PHRASES.some(p => lower.includes(p))) return 3;
  if (LOW_WEIGHT_PHRASES.some(p => lower.includes(p))) return 1;
  return 2;
}

function extractWeightedSkills(text) {
  const weighted = {};
  for (const line of text.split("\n")) {
    const weight = classifyWeight(line);
    for (const token of tokenize(line)) {
      if (SKILL_SET.has(token)) {
        weighted[token] = Math.max(weighted[token] || 0, weight);
      }
    }
  }
  return weighted;
}

function computeMatch(weightedSkills, resumeSkills) {
  const resumeSet = new Set(resumeSkills);
  const matched = [];
  const missing = [];
  let score = 0;
  let maxScore = 0;

  for (const [skill, weight] of Object.entries(weightedSkills)) {
    maxScore += weight;
    if (resumeSet.has(skill)) {
      score += weight;
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  return {
    score: maxScore === 0 ? 0 : Math.round((score / maxScore) * 100),
    matched,
    missing
  };
}

// --- Responsibilities ---

function cleanBullet(line) {
  return line.replace(/[•\-]/g, "").replace(/\s+/g, " ").trim();
}

function extractResponsibilities(text) {
  return text
    .split("\n")
    .map(l => l.trim())
    .filter(line => {
      if (!line || line.length < 30) return false;
      const lower = line.toLowerCase();
      return !SKIP_LINE_PHRASES.some(p => lower.includes(p));
    })
    .filter(line =>
      line.startsWith("•") ||
      line.startsWith("-") ||
      RESPONSIBILITY_ACTION_RE.test(line)
    )
    .slice(0, 6)
    .map(cleanBullet);
}

// --- Experience ---

function parseExperience(match) {
  const min = parseInt(match[1]);
  const max = match[2] != null ? parseInt(match[2]) : null;
  return { min, max };
}

function formatExperience(exp) {
  if (!exp || exp.min == null) return "Not found";
  return exp.max != null ? `${exp.min} - ${exp.max} years` : `${exp.min}+ years`;
}

function extractExperience(text) {
  for (const pattern of EXPERIENCE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return parseExperience(match);
  }
  return { min: null, max: null };
}

// --- Job Extraction ---

function getJobDescriptionText() {
  return document.querySelector("#job-details")?.innerText || "";
}

function extractJobDetails() {
  const text = getJobDescriptionText();
  if (!text) return {};

  return {
    experience: extractExperience(text),
    skills: extractSkillsFromTokens(tokenize(text)),
    responsibilities: extractResponsibilities(text)
  };
}

// --- UI ---

function injectStyles() {
  if (document.getElementById("job-assist-style")) return;

  const style = document.createElement("style");
  style.id = "job-assist-style";
  style.textContent = `
    .ja-card {
      background: white;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 12px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .ja-card-title { font-weight: bold; margin-bottom: 8px; }
    .ja-chip {
      background: #eef3f8;
      padding: 5px 10px;
      border-radius: 14px;
      font-size: 12px;
    }
    .ja-chip-list { display: flex; flex-wrap: wrap; gap: 6px; }
    .ja-highlight { color: #0073b1; font-weight: bold; }
    .ja-score { font-size: 18px; }
    .ja-section { margin-top: 8px; }
    .ja-responsibilities {
      padding-left: 18px;
      line-height: 1.5;
      font-size: 13px;
    }
    .ja-sidebar {
      position: fixed;
      top: 0;
      right: 0;
      width: 360px;
      height: 100%;
      background: #f9fafb;
      z-index: 999999;
      box-shadow: -3px 0 10px rgba(0,0,0,0.15);
      display: flex;
      flex-direction: column;
    }
    .ja-header {
      padding: 12px;
      background: #0073b1;
      color: white;
      display: flex;
      justify-content: space-between;
    }
    .ja-body { padding: 12px; overflow-y: auto; flex: 1; }
    .ja-btn {
      width: 100%;
      padding: 10px;
      background: #0073b1;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
    }
    .ja-close-btn {
      border: none;
      background: transparent;
      font-size: 18px;
      cursor: pointer;
      color: rgba(255,255,255,0.85);
      padding: 6px;
      border-radius: 6px;
      transition: all 0.2s ease;
    }
    .ja-close-btn:hover {
      background: rgba(255,255,255,0.2);
      color: #ff4d4f;
    }
  `;
  document.head.appendChild(style);
}

function card(title, content) {
  return `
    <div class="ja-card">
      <div class="ja-card-title">${title}</div>
      ${content}
    </div>`;
}

function chipList(skills) {
  return `<div class="ja-chip-list">${skills.map(s => `<span class="ja-chip">${s}</span>`).join("")}</div>`;
}

function renderUI(data, matchData) {
  const output = document.getElementById("output");
  const sections = [
    card("Experience", `<div class="ja-highlight">${formatExperience(data.experience)}</div>`),
    card("Skills", chipList(data.skills || [])),
  ];

  if (matchData) {
    sections.push(card("Match Score", `
      <div class="ja-highlight ja-score">${matchData.score}%</div>
      <div class="ja-section">
        <strong>✅ Matched:</strong>
        ${chipList(matchData.matched)}
      </div>
      <div class="ja-section">
        <strong>❌ Missing:</strong>
        ${chipList(matchData.missing)}
      </div>
    `));
  }

  sections.push(card("Responsibilities", `
    <ul class="ja-responsibilities">
      ${(data.responsibilities || []).map(r => `<li>${r}</li>`).join("")}
    </ul>
  `));

  output.innerHTML = sections.join("");
}

// --- Sidebar ---

window.createSidebar = function () {
  const existing = document.getElementById("job-assist-sidebar");
  if (existing) {
    existing.style.display = "flex";
    return;
  }

  injectStyles();

  const sidebar = document.createElement("div");
  sidebar.id = "job-assist-sidebar";
  sidebar.className = "ja-sidebar";
  sidebar.innerHTML = `
    <div class="ja-header">
      <strong>Job Assist</strong>
      <button id="closeSidebar" class="ja-close-btn">✕</button>
    </div>
    <div class="ja-body">
      <button id="analyzeBtn" class="ja-btn">Analyze Job</button>
      <div id="output" style="margin-top:15px;"></div>
    </div>
  `;

  document.body.appendChild(sidebar);

  document.getElementById("closeSidebar").onclick = () => {
    sidebar.style.display = "none";
  };

  document.getElementById("analyzeBtn").onclick = async () => {
    const output = document.getElementById("output");
    output.innerHTML = "Analyzing...";

    const jobData = extractJobDetails();
    const jdText = getJobDescriptionText();
    const resumeSkills = extractResumeSkills(await getResumeText());
    const matchData = computeMatch(extractWeightedSkills(jdText), resumeSkills);

    renderUI(jobData, matchData);
  };
};
