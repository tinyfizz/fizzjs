export const games = [
  { id: 'tap-game', load: () => import('../tap-game/scene.mjs') },
  { id: 'match-3', load: () => import('./match-3.mjs') },
  { id: 'merge', load: () => import('./merge.mjs') },
  { id: 'idle', load: () => import('./idle.mjs') },
  { id: 'runner', load: () => import('./runner.mjs') },
  { id: 'virtual-pet', load: () => import('./virtual-pet.mjs') },
  { id: 'dress-up', load: () => import('./dress-up.mjs') },
  { id: 'cards', load: () => import('./cards.mjs') },
  { id: 'interest-card', load: () => import('./interest-card.mjs') },
  { id: 'character', load: () => import('./character.mjs') },
];
