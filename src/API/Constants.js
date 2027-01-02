// npm start on a PC can use a local backend: REACT_APP_API_URL in .env.development.local (not used by npm run build)
export const BASE_URL = process.env.REACT_APP_API_URL || "https://api.hoteloceanviewvizag.in/";
//export const BASE_URL = "https://hotel.pminfotechsolutions.in/";

//export const BASE_URL = "http://localhost:8080/";

export const STATUS_CODE = {
  INTERNAL_SERVER_ERROR: 500,
  SUCCESS: 200,
};