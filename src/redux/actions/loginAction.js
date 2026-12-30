import * as types from "./actionTypes"
import { loginApi } from "../../redux/apis/loginApi"; // we'll define this API next
import API from "../../API/API";

// Start Action
export const loginStart = () => ({
  type: types.LOGIN_START,
});

// Success Action
export const loginSuccess = (data) => ({
  type: types.LOGIN_SUCCESS,
  payload: data,
});

// Error Action
export const loginError = (error) => ({
  type: types.LOGIN_ERROR,
  payload: error,
});

// Logout Action
export const logoutUser = (navigate) => {
  return async (dispatch) => {
    try {
      const userStr = localStorage.getItem("user");
      let user = null;
      if (userStr) {
        user = JSON.parse(userStr);
      }
      
      // Do not end shift on logout - shift remains open and continuous until explicit handover/tally
      // Shift should only end via explicit handover
    } catch (err) {
      console.error("Failed to end shift:", err);
    }

    // Now safely clear tokens
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("user_name");
    localStorage.removeItem("role");

    dispatch({
      type: types.LOGOUT_USER,
    });

    if (navigate) {
      navigate("/login", { replace: true });
    }
  };
};

// Main Initiator (Thunk)
export const loginInitiate = (credentials, navigate) => {
  return function (dispatch) {
    dispatch(loginStart());

    loginApi(credentials)
      .then(async (res) => {
        const userData = res?.data;
        const token = userData?.access_token || userData?.token;
        const user = userData?.user;
        const role = (user?.role || "").toLowerCase();

        // Enforcement: Admins/Superadmins MUST use Admin Login mode
        if (!credentials.is_admin_login && (role === "admin" || role === "superadmin")) {
          dispatch(loginError("Admins must login via Admin Login mode only."));
          return;
        }

        // Optional: Regular users should use the Shift Login mode (User mode)
        if (credentials.is_admin_login && role === "user") {
           dispatch(loginError("Regular users must login via Shift Login mode only."));
           return;
        }

        // Store token & user safely in localStorage
        if (token) localStorage.setItem("token", token);
        if (user) {
          localStorage.setItem("user", JSON.stringify(user));
          localStorage.setItem("user_name", user.username || user.name || "");
          localStorage.setItem("role", (user.role || "").toLowerCase());
        }

        if (user && role === "user") {
          try {
            const api = new API();
            await api.post("api/shifts/start", null, true);
          } catch (err) {
            console.error("Failed to start shift:", err);
          }
        }

        dispatch(loginSuccess({ user, token }));
        // replace: the login page is dropped from history, so Back does not return to it
        navigate("/dashboard", { replace: true });
      })
      .catch((error) => {
        console.error("login error", error);
        const msg = error.response?.data?.message || error.message || "Login failed";
        dispatch(loginError(msg));
      });

  };
};

export default {
  loginInitiate,
  logoutUser,
};
