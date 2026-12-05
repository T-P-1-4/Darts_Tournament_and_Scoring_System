import { createRouter, createWebHistory } from 'vue-router'
import identificationController from '../controllers/IdentityController';


const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('../views/HomeView.vue')
  },
  {
    path: '/about',
    name: 'about',
    // route level code-splitting
    // this generates a separate chunk (about.[hash].js) for this route
    // which is lazy-loaded when the route is visited.
    component: () => import(/* webpackChunkName: "about" */ '../views/HomeView.vue')
  },
  {
    path: '/imprint',
    name: 'imprint',
    component: () => import('../views/ImprintView.vue')
  },
  {
    path: '/game',
    name: 'game',
    component: () => import('../views/ScoringInterfaceView.vue')
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue')
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../views/RegisterView.vue')
  },
  {
    path: '/config',
    name: 'config',
    component: () => import('../views/LocalGameConfigView.vue')
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: {
      requiresAuth: false
    }
  },
  {
   path: '/tournament/:tournamentId',
    name: 'tournament',
    component: () => import('../views/TournamentView.vue')
  },
  {
   path: '/tournament/create',
    name: 'create-tournament',
    component: () => import('../views/TournamentCreationView.vue')
  },
  /*{
   path: '/tournament/register',
    name: 'register-tournament',
    component: () => import('../views/TournamentRegisterView.vue')
  },*/
  {
   path: '/tournament/:tournamentId/register',
    name: 'register-tournament',
    component: () => import('../views/TournamentRegisterView.vue')
  },
  {
   path: '/tournament/:tournamentId/board',
    name: 'board',
    component: () => import('../views/TournamentBoardView.vue')
  },
  
]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes
})


router.beforeEach(async (to, from, next) => {

  // Check if next page needs auth
  if (to.meta.requiresAuth) {

    // get session and role
    const hasAccess = await identificationController.hasAccess();

    if (!hasAccess) {
      return next('/login');
    }
  }

  // gain access
  next();
});

export default router
