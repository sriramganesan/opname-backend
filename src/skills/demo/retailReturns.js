function containsAny(text, words) {
  const v = String(text || '').toLowerCase();
  return words.some((w) => v.includes(w));
}

function isRetailReturnIntent(text) {
  return containsAny(text, ['return', 'refund', 'send it back', 'damaged', 'broken', 'cracked']);
}

function createRetailState() {
  return { active: false, step: null, channel: null, orderNumber: null, reason: null, resolution: null };
}

function handleRetailReturn(text, state) {
  const value = String(text || '').trim();
  const lower = value.toLowerCase();

  if (!state.active) {
    if (!isRetailReturnIntent(value)) return null;
    state.active = true;
    state.step = 'channel';
    return { text: 'I can help with the return. Was the item purchased online or in a store?' };
  }

  if (state.step === 'channel') {
    if (containsAny(lower, ['online', 'web', 'website'])) state.channel = 'online';
    else if (containsAny(lower, ['store', 'in store', 'shop'])) state.channel = 'store';
    else return { text: 'Was it purchased online or in a store?' };
    state.step = 'order';
    return { text: 'Got it. What is the demo order number?' };
  }

  if (state.step === 'order') {
    const match = value.match(/\b\d{4,10}\b/);
    state.orderNumber = match ? match[0] : value;
    state.step = 'reason';
    if (state.orderNumber === '839201') {
      return { text: 'I found demo order 839201 for a Samsung 65 inch television, delivered August 8 for 899 dollars. What is the reason for the return?' };
    }
    return { text: 'I found the synthetic demo order. Is the item damaged, defective, or simply no longer wanted?' };
  }

  if (state.step === 'reason') {
    if (containsAny(lower, ['damaged', 'cracked', 'broken'])) state.reason = 'damaged';
    else if (containsAny(lower, ['defective', 'not working', 'doesn\'t work', 'does not work'])) state.reason = 'defective';
    else state.reason = 'changed_mind';
    state.step = 'resolution';
    return { text: 'Thanks. Would you prefer a replacement or a refund?' };
  }

  if (state.step === 'resolution') {
    if (containsAny(lower, ['replacement', 'replace', 'new one'])) state.resolution = 'replacement';
    else if (containsAny(lower, ['refund', 'money back'])) state.resolution = 'refund';
    else return { text: 'Would you prefer a replacement or a refund?' };
    state.step = 'complete';
    return {
      text: `I have the order, return reason, and your ${state.resolution} preference. This demo return requires specialist approval. I have everything the specialist needs.`,
      escalate: true,
      reason: 'demo_retail_return_ready',
      outcome: 'demo_retail_return_intake',
    };
  }

  return null;
}

module.exports = { createRetailState, handleRetailReturn, isRetailReturnIntent };
