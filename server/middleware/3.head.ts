// The routes in *.get.ts answer 404 to HEAD: let them handle it as a GET, whose body Node drops.
export default defineEventHandler((event) => {
  if (event.method === 'HEAD') event._method = 'GET'
})
