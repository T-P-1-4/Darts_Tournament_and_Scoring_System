export default {
  async fetch(request, env, ctx) {
    return new Response(
      "Access Worker is not implemented yet.",
      {
        status: 501,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  },
};