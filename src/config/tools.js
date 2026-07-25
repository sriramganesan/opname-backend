const TOOLS = [
  {
    name: 'escalate_to_human',
    description: 'Transfer the caller to a real human agent. Use when: caller asks for a person, you cannot understand after one attempt, or situation is too complex.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for transfer' },
      },
      required: ['reason'],
    },
  },
];

module.exports = { TOOLS };
