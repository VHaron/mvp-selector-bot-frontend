export const ROOMS: Record<string, string> = {
  '246': 'GGNet', '247': 'iPoker', '252': 'WPN', '264': 'PD', '265': 'Coin'
};

export const ROOM_DOMAINS: Record<string, string> = {
  '246': 'ggpoker.com', '247': 'redstar.games', '252': 'americascardroom.eu',
  '264': 'pokerdom.com', '265': 'coinpoker.com'
};

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';