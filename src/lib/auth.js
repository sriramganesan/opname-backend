const { supabase } = require('../../db');

async function requireUser(request, reply) {
  const header = request.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    reply.code(401).send({ error: 'Authentication required' });
    return null;
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    reply.code(401).send({ error: 'Invalid or expired session' });
    return null;
  }
  return data.user;
}

module.exports = { requireUser };
