function containsAny(text, words) {
  const v = String(text || '').toLowerCase();
  return words.some((w) => v.includes(w));
}

function isBankDisputeIntent(text) {
  return containsAny(text, ['dispute', 'charge', 'transaction', 'fraud', 'don\'t recognize', 'do not recognize', 'not mine']);
}

function createBankState() {
  return { active: false, step: null, last4: null, transaction: null, merchantRecognized: null, cardPossession: null, authorizedUser: null };
}

function yes(text) { return /\b(yes|yeah|yep|i do|correct|still have|recognize)\b/i.test(String(text || '')); }
function no(text) { return /\b(no|nope|don'?t|do not|not)\b/i.test(String(text || '')); }

function handleBankDispute(text, state) {
  const value = String(text || '').trim();
  const lower = value.toLowerCase();

  if (!state.active) {
    if (!isBankDisputeIntent(value)) return null;
    state.active = true;
    state.step = 'last4';
    return { text: 'I can help collect the dispute details. For this fictional demo only, what are the last four digits of the demo card?' };
  }

  if (state.step === 'last4') {
    const match = value.match(/\b\d{4}\b/);
    if (!match) return { text: 'Please give only the four synthetic demo digits. Try 4821 for the showcase.' };
    state.last4 = match[0];
    state.step = 'transaction';
    if (state.last4 === '4821') {
      return { text: 'I found demo card ending 4821. Which transaction is the issue: 679 dollars at XYZ Electronics, 428 dollars at Delta Airlines, or another charge?' };
    }
    return { text: 'I found the synthetic demo card. Tell me the merchant or amount of the transaction you want to dispute.' };
  }

  if (state.step === 'transaction') {
    if (containsAny(lower, ['679', 'xyz', 'electronics'])) state.transaction = '$679 at XYZ Electronics';
    else if (containsAny(lower, ['428', 'delta', 'airlines'])) state.transaction = '$428 at Delta Airlines';
    else state.transaction = value;
    state.step = 'merchant';
    return { text: `I found ${state.transaction}. Do you recognize the merchant or transaction?` };
  }

  if (state.step === 'merchant') {
    if (yes(value) && !no(value)) state.merchantRecognized = true;
    else if (no(value)) state.merchantRecognized = false;
    else return { text: 'Do you recognize that merchant or transaction?' };
    state.step = 'possession';
    return { text: 'Do you still have the physical card in your possession?' };
  }

  if (state.step === 'possession') {
    if (yes(value) && !no(value)) state.cardPossession = true;
    else if (no(value)) state.cardPossession = false;
    else return { text: 'Do you still have the physical card?' };
    state.step = 'authorized';
    return { text: 'Did you authorize anyone else to use this card?' };
  }

  if (state.step === 'authorized') {
    if (yes(value) && !no(value)) state.authorizedUser = true;
    else if (no(value)) state.authorizedUser = false;
    else return { text: 'Did you authorize anyone else to use the card?' };
    state.step = 'complete';
    return {
      text: 'I have captured the transaction, merchant recognition, card possession, and authorized-user details. This fictional dispute now needs a fraud specialist. I have captured the intake details for the handoff.',
      escalate: true,
      reason: 'demo_bank_dispute_ready',
      outcome: 'demo_bank_dispute_intake',
    };
  }

  return null;
}

module.exports = { createBankState, handleBankDispute, isBankDisputeIntent };
