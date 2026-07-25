function getLanguageConfig(lang) {
  const configs = {
    nl: {
      sttLanguage: 'nl-NL',
      speechModel: 'nova-3-general',
      ttsProvider: 'google',
      ttsVoice: 'nl-NL-Wavenet-D',
      hints: 'APK,keuring,onderhoud,reparatie,afspraak,inplannen,band,wissel,motorolie,rem,uitlaat,diagnose,garage,werkplaats,rijbewijs,verzekering,vrijdag,maandag,dinsdag,woensdag,donderdag,zaterdag',
    },
    en: {
      sttLanguage: 'en-US',
      speechModel: 'nova-3',
      ttsProvider: 'ElevenLabs',
      ttsVoice: process.env.ELEVENLABS_VOICE_ID || 'cgSgspJ2msm6clMCkdW9',
      hints: 'oil change,tire rotation,brake inspection,emissions,APK,appointment,schedule,estimate,repair,diagnostic,alignment,transmission,engine,filter,coolant,battery,warranty',
    },
  };
  return configs[lang] || configs.nl;
}

function buildGreeting(business) {
  const lang = business.language || 'nl';
  if (lang === 'en') {
    return 'Good afternoon, you have reached ' + business.name +
      ', this is ' + business.agent_name + '. How can I help you today?';
  }
  return 'Goedemiddag, u spreekt met ' + business.agent_name +
    ' van ' + business.name + '. Waarmee kan ik u helpen?';
}

module.exports = { getLanguageConfig, buildGreeting };
