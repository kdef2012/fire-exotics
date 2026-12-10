(function () {
  let chatHistory = [];
  let isOpen = false;

  window.toggleAiChat = function () {
    isOpen = !isOpen;
    document.getElementById('ai-chat-drawer').classList.toggle('open', isOpen);
    if (isOpen) document.getElementById('ai-chat-input').focus();
  };

  window.sendQuickAiPrompt = function (text) {
    document.getElementById('ai-chat-input').value = text;
    submitAiChat(new Event('submit'));
  };

  function appendMsg(role, text) {
    const box = document.getElementById('ai-chat-messages');
    const div = document.createElement('div');
    div.className = `ai-msg ${role}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  window.submitAiChat = async function (e) {
    e.preventDefault();
    const input = document.getElementById('ai-chat-input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';

    appendMsg('user', text);
    chatHistory.push({ role: 'user', content: text });
    window.FIRE_STORE?.trackEvent('ai_chat', { q: text.slice(0, 80) });

    const typing = document.createElement('div');
    typing.className = 'ai-msg assistant';
    typing.textContent = 'Thinking... 🔥';
    const box = document.getElementById('ai-chat-messages');
    box.appendChild(typing);
    box.scrollTop = box.scrollHeight;

    try {
      const pups = window.FIRE_STORE.getState().pups;
      const res = await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'concierge', messages: chatHistory, context: { pups } })
      });
      const data = await res.json();
      typing.remove();

      if (res.ok && data.reply) {
        chatHistory.push({ role: 'assistant', content: data.reply });
        appendMsg('assistant', data.reply);
      } else {
        const errHint = data.error ? ` (${data.error})` : '';
        const fallback = `We're Fire Exotics in Winston-Salem, NC! Any puppy can be reserved with a $500 non-refundable deposit, and we offer live FaceTime calls + nationwide delivery.${errHint}`;
        appendMsg('assistant', fallback);
      }
    } catch (_) {
      typing.remove();
      appendMsg('assistant', `Ask us about any puppy, our $500 deposit, Tantrum's $1,000 stud fee, or nationwide Flight Nanny delivery! (Live Claude AI activates automatically once deployed on Vercel with ANTHROPIC_API_KEY.)`);
    }
  };
})();
