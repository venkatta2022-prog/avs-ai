(function attachOfflineAssistant(root) {
  const knowledge = [
    { keys: ['capital of france'], reply: 'The capital of France is Paris.' },
    { keys: ['capital of japan'], reply: 'The capital of Japan is Tokyo.' },
    { keys: ['capital of india'], reply: 'The capital of India is New Delhi.' },
    { keys: ['photosynthesis'], reply: 'Photosynthesis is how plants use sunlight, water, and carbon dioxide to make sugars for energy, releasing oxygen as a byproduct.' },
    { keys: ['gravity'], reply: 'Gravity is the attraction between objects with mass. On Earth, it pulls objects toward the planet’s center.' },
    { keys: ['water boil', 'boiling point of water'], reply: 'At standard atmospheric pressure, pure water boils at 100°C (212°F). The boiling point changes with air pressure.' },
    { keys: ['html'], reply: 'HTML (HyperText Markup Language) describes the structure and meaning of content on a web page.' },
    { keys: ['css'], reply: 'CSS (Cascading Style Sheets) controls how web content looks, including layout, color, and typography.' },
    { keys: ['javascript'], reply: 'JavaScript is a programming language commonly used to add interactive behavior to websites.' },
    { keys: ['solar system'], reply: 'Our solar system includes the Sun, eight planets, their moons, and many smaller bodies such as asteroids and comets.' }
  ];

  function calculate(expression) {
    const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g);
    if (!tokens || tokens.join('') !== expression.replace(/\s+/g, '') || expression.length > 100) return null;
    let position = 0;
    function primary() {
      const token = tokens[position++];
      if (token === '+' || token === '-') {
        const value = primary();
        return token === '-' ? -value : value;
      }
      if (token === '(') {
        const value = sum();
        if (tokens[position++] !== ')') throw new Error('Unclosed parenthesis');
        return value;
      }
      if (!token || !/^\d/.test(token)) throw new Error('Expected a number');
      return Number(token);
    }
    function power() {
      const base = primary();
      if (tokens[position] === '^' || tokens[position] === '%') {
        const operator = tokens[position++];
        const exponent = power();
        return operator === '^' ? base ** exponent : base % exponent;
      }
      return base;
    }
    function product() {
      let value = power();
      while (['*', '/'].includes(tokens[position])) {
        const operator = tokens[position++];
        const right = power();
        value = operator === '*' ? value * right : value / right;
      }
      return value;
    }
    function sum() {
      let value = product();
      while (['+', '-'].includes(tokens[position])) {
        const operator = tokens[position++];
        const right = product();
        value = operator === '+' ? value + right : value - right;
      }
      return value;
    }
    try {
      const result = sum();
      if (position !== tokens.length || !Number.isFinite(result)) return null;
      return Number.isInteger(result) ? String(result) : String(Number(result.toPrecision(10)));
    } catch {
      return null;
    }
  }

  function writeText(prompt) {
    const request = prompt.match(/^(?:write|draft)\s+(?:an?\s+)?(email|message|note|paragraph|caption|thank-you note)\s+(?:about|for|to)\s+(.+)$/i);
    if (request) {
      const type = request[1].toLowerCase();
      const topic = request[2].replace(/[.!?]+$/, '').trim();
      if (type === 'email') return `Subject: ${topic}\n\nHi,\n\nI’m writing about ${topic}. Please let me know what you think when you have a chance.\n\nBest,\n[Your name]\n\nThis is a simple offline draft. Personalize the details before sending.`;
      if (type === 'caption') return `${topic} — a little moment worth remembering.`;
      return `Hi,\n\nI wanted to reach out about ${topic}. Thanks for taking the time to read this. Let me know if you’d like to discuss it further.\n\nBest,\n[Your name]\n\nThis is a simple offline draft. Personalize it to fit your situation.`;
    }
    const match = prompt.match(/^(?:rewrite|improve|fix grammar)(?:\s+this)?\s*:\s*(.+)$/i);
    if (match) {
      let text = match[1].trim().replace(/\s+/g, ' ');
      text = text.replace(/\bi\b/g, 'I').replace(/\bi'm\b/gi, 'I’m').replace(/\bdont\b/gi, 'don’t').replace(/\bcant\b/gi, 'can’t').replace(/\bwont\b/gi, 'won’t');
      text = text.charAt(0).toLocaleUpperCase() + text.slice(1);
      if (!/[.!?]$/.test(text)) text += '.';
      return `Suggested edit:\n${text}\n\nThis is a basic offline edit; review it for your intended meaning.`;
    }
    return null;
  }

  function reply(prompt) {
    const text = prompt.trim();
    const normalized = text.toLocaleLowerCase();
    const calculation = text.match(/^(?:what is\s+|calculate\s+|solve\s+)?([0-9\s()+\-*/%^.]+)[?=]?$/i);
    if (calculation && /[0-9]/.test(calculation[1])) {
      const result = calculate(calculation[1].trim());
      if (result !== null) return `${calculation[1].trim()} = ${result}`;
    }
    if (/\b(time|date|today|day of the week)\b/.test(normalized)) {
      const now = new Date();
      if (/\btime\b/.test(normalized) && !/\bdate|today|day of the week\b/.test(normalized)) {
        return `The time on this device is ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(now)}.`;
      }
      return `It is ${new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(now)} on this device.`;
    }
    const writing = writeText(text);
    if (writing) return writing;
    if (/\b(hello|hi|hey)\b/.test(normalized)) return 'Hi! I’m AV’S AI, a small assistant that works offline. I can answer a few built-in questions, do arithmetic, help with simple writing, and tell you the date or time on this device.';
    if (/\b(who are you|what can you do|help)\b/.test(normalized)) return 'I’m AV’S AI 2.0, an offline assistant. Try “What time is it?”, “(12 + 8) * 3”, “What is photosynthesis?”, or “Rewrite: i dont know”. I use built-in rules and knowledge—not a cloud AI model.';
    const item = knowledge.find((entry) => entry.keys.some((key) => normalized.includes(key)));
    if (item) return item.reply;
    if (/\b(brainstorm|ideas?)\b/.test(normalized)) return 'Here are a few offline starting points:\n• Make a small tool that solves a daily annoyance.\n• Turn something you already know into a short guide.\n• Plan a one-week experiment to learn a new skill.\n\nShare a topic and I can help shape a simple outline.';
    return 'I don’t have enough built-in information to answer that accurately. I work fully offline and don’t use an online AI model or search the web. Try a simple calculation, a supported topic, basic writing help, or the date and time.';
  }

  const api = { calculate, reply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OfflineAssistant = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
