import { BASE_URL } from '../API/Constants';

export const getImageUrl = (path) => {
  if (!path) return '';
  if (typeof path !== 'string') path = String(path);
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const cleanPath = path
    .replace(/^storage\/app\/public\//, '')
    .replace(/^storage\//, '')
    .replace(/^\//, '');

  const baseUrl = (BASE_URL || 'https://api.hotelmarinagrand.in/').replace(/\/$/, '');
  return `${baseUrl}/storage/${cleanPath}`;
};

export default getImageUrl;
