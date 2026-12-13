export default {
  '/api/**': { target: process.env.API_HTTP ?? 'http://localhost:5191' },
};
