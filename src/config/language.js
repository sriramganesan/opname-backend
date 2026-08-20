const LANGUAGE_CONFIGS = {
  nl: {
    code: 'nl',
    sttLanguage: 'nl-NL',
    speechModel: 'nova-3-general',
    transcriptionProvider: 'deepgram',
    ttsProvider: 'google',
    ttsVoice: 'nl-NL-Wavenet-D',
    interruptSensitivity: 'low',
    hints: 'APK,keuring,onderhoud,reparatie,afspraak,inplannen,band,wissel,motorolie,rem,uitlaat,diagnose,garage,werkplaats,rijbewijs,verzekering,vrijdag,maandag,dinsdag,woensdag,donderdag,zaterdag',
    transferLine: 'Natuurlijk. Ik verbind u nu door met een medewerker. Een ogenblik alstublieft.',
    transferUnavailable: 'Op dit moment is er helaas niemand beschikbaar. We nemen zo snel mogelijk contact met u op. Bedankt voor het bellen.',
    technicalIssue: 'Sorry, er is even een technisch probleem. Kunt u het over een moment opnieuw proberen?',
    repeatPrompt: 'Sorry, kunt u dat nog een keer zeggen?',
  },
  en: {
    code: 'en',
    sttLanguage: 'en-US',
    speechModel: 'nova-3',
    transcriptionProvider: 'deepgram',
    ttsProvider: 'google',
    ttsVoice: 'en-US-Journey-F',
    interruptSensitivity: 'low',
    hints: 'oil change,tire rotation,brake inspection,emissions,APK,appointment,schedule,estimate,repair,diagnostic,alignment,transmission,engine,filter,coolant,battery,warranty',
    transferLine: 'I can help with that. Let me connect you with a team member. One moment, please.',
    transferUnavailable: 'I’m sorry, no one is available right now. The team will follow up as soon as possible. Thanks for calling.',
    technicalIssue: 'Sorry, there’s a technical issue at the moment. Please try again in a moment.',
    repeatPrompt: 'Sorry, could you say that once more?',
  },
};

function getLanguageConfig(lang) {
  return LANGUAGE_CONFIGS[lang] || LANGUAGE_CONFIGS.nl;
}

function buildGreeting(business) {
  const lang = business.language || 'nl';
  if (lang === 'en') {
    return 'Thanks for calling ' + business.name + '. This is ' +
      (business.agent_name || 'Sarah') + '. How can I help?';
  }
  return 'Bedankt voor het bellen met ' + business.name + '. U spreekt met ' +
    (business.agent_name || 'Eva') + '. Waarmee kan ik u helpen?';
}

module.exports = { LANGUAGE_CONFIGS, getLanguageConfig, buildGreeting };
