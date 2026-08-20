const BANK_CUSTOMERS = {
  '1047': {
    name: 'Maya Chen', customerIdLast4: '1047',
    accounts: [
      { type:'checking', last4:'7712', balance:4286.42, available:3911.42, lastDeposit:{ amount:2400, date:'August 16', description:'Payroll deposit' } },
      { type:'savings', last4:'4408', balance:12840.15, available:12840.15 },
    ],
    cards: [{ last4:'4821', balance:1217.36, availableCredit:3782.64, paymentDue:'September 4', minimumDue:45.00 }],
    transactions: [
      { amount:679, merchant:'XYZ Electronics', date:'August 18', status:'posted', card:'4821' },
      { amount:428, merchant:'Delta Airlines', date:'August 15', status:'posted', card:'4821' },
      { amount:125, merchant:'Fresh Market', date:'August 19', status:'pending', account:'7712' },
      { amount:250, merchant:'Northstar ATM', date:'August 18', status:'posted', account:'7712' },
      { amount:1850, merchant:'Parkview Apartments', date:'August 1', status:'posted', account:'7712' },
    ]
  }
};

const RETAIL_CUSTOMERS = {
  '5558': { name:'Jordan Lee', customerIdLast4:'5558', orders:[
    { order:'839201', product:'Samsung 65 inch television', category:'electronics', price:899, ordered:'August 5', delivered:'August 8', status:'delivered', returnWindowDays:30, warranty:'1 year manufacturer warranty' },
    { order:'731445', product:'AeroRun running shoes', category:'apparel', price:119, ordered:'August 12', delivered:'August 15', status:'delivered', returnWindowDays:30, warranty:'standard return policy' },
    { order:'625390', product:'Northstar 14 inch laptop', category:'electronics', price:1299, ordered:'July 28', delivered:'August 1', status:'delivered', returnWindowDays:30, warranty:'1 year manufacturer warranty' },
    { order:'990214', product:'French-door refrigerator', category:'appliance', price:1899, ordered:'August 10', delivered:null, status:'out for delivery', eta:'August 20, 2 PM to 6 PM', returnWindowDays:30, warranty:'2 year appliance warranty' },
    { order:'445812', product:'Oak dining table', category:'furniture', price:749, ordered:'August 2', delivered:'August 11', status:'delivered', returnWindowDays:30, warranty:'1 year limited warranty' },
    { order:'518003', product:'Kitchen blender', category:'home', price:89, ordered:'August 7', delivered:'August 10', status:'refunded', refundAmount:89, refundDate:'August 18', returnWindowDays:30, warranty:'1 year limited warranty' },
  ]}
};

const SMB_CUSTOMERS = {
  '2214': { name:'Alex Morgan', customerIdLast4:'2214', vehicles:[
    { vehicle:'2021 Honda CR-V', plateLast4:'6K21', appointment:'August 21 at 10:30 AM', status:'scheduled', estimate:79.99, service:'oil change and tire rotation', history:['Brake pads replaced July 12 — $468','Oil change May 4 — $49.99'] },
    { vehicle:'2018 BMW 330i', plateLast4:'9B18', appointment:null, status:'ready for pickup', estimate:642.50, service:'front brake service', history:['Diagnostic August 18 — brake wear confirmed'] },
  ]}
};
module.exports={BANK_CUSTOMERS,RETAIL_CUSTOMERS,SMB_CUSTOMERS};
