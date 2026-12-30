import { useEffect, useState } from "react";
import { Box, Typography, Button, Checkbox, CircularProgress } from "@mui/material";
import { toast } from "react-toastify";
import API from "../API/API";
import { ADMIN_MENU_GROUPS, ADMIN_MENU_KEYS, USER_PERM_ITEMS } from "../config/adminMenus";

const api = new API();

// SUPERADMIN only: tick = ADMIN role sees that sidebar menu, untick = hidden for ADMIN.
export default function AdminAccessMaster() {
  const [hidden, setHidden] = useState([]);
  const [userPerms, setUserPerms] = useState({}); // { "checkout-credit": ["VAMSI"], ... }
  const [users, setUsers] = useState([]); // accounts with role "user"
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("api/admin-access");
        setHidden((res?.data?.hidden || []).filter((k) => ADMIN_MENU_KEYS.includes(k)));
        setUserPerms(res?.data?.user_perms || {});
        setUsers(res?.data?.users || []);
      } catch (e) {
        // API helper shows the error
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // saved at once on every tick / untick (no Save button)
  const save = async (next, msg) => {
    const before = hidden;
    setHidden(next);
    setSaving(true);
    try {
      await api.post("api/admin-access", { hidden: next });
      toast.success(msg);
      window.dispatchEvent(new CustomEvent("admin-access-changed"));
    } catch (e) {
      setHidden(before); // not saved: put the tick back
    } finally {
      setSaving(false);
    }
  };
  // user permissions: tick a user name under an action = that user account may use it
  const saveUserPerms = async (next, msg) => {
    const before = userPerms;
    setUserPerms(next);
    setSaving(true);
    try {
      await api.post("api/admin-access", { user_perms: next });
      toast.success(msg);
    } catch (e) {
      setUserPerms(before);
    } finally {
      setSaving(false);
    }
  };
  const toggleUser = (perm, name) => {
    if (saving) return;
    const list = userPerms[perm.key] || [];
    const has = list.includes(name);
    saveUserPerms({ ...userPerms, [perm.key]: has ? list.filter((n) => n !== name) : [...list, name] },
      `${perm.text}: ${has ? "removed from" : "allowed for"} ${name}`);
  };
  const setPermAll = (perm, on) => {
    if (saving) return;
    saveUserPerms({ ...userPerms, [perm.key]: on ? [...users] : [] }, `${perm.text}: ${on ? "allowed for all users" : "removed from all users"}`);
  };

  const toggle = (it) => {
    if (saving) return;
    const showNow = hidden.includes(it.key);
    save(showNow ? hidden.filter((k) => k !== it.key) : [...hidden, it.key], `${it.text}: ${showNow ? "shown to" : "hidden from"} ADMIN`);
  };
  const setGroup = (items, show) => {
    if (saving) return;
    const keys = items.map((i) => i.key);
    save(show ? hidden.filter((k) => !keys.includes(k)) : [...new Set([...hidden, ...keys])], show ? "All shown to ADMIN" : "All hidden from ADMIN");
  };

  if (loading) return <Box sx={{ p: 3, textAlign: "center" }}><CircularProgress size={28} /></Box>;

  const btn = { borderRadius: 0, fontSize: "11px", fontWeight: "bold", py: 0.3, px: 1.5, minWidth: 0 };

  return (
    <Box sx={{ border: "1px solid #3a4a6b", bgcolor: "#0b1120", p: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
        <Box>
          <Typography variant="h6">Admin Access</Typography>
          <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>
            Tick = ADMIN sees the menu. Untick = hidden for ADMIN. Saved at once. SUPERADMIN always sees everything.
          </Typography>
        </Box>
        {saving && <CircularProgress size={20} />}
      </Box>

      {ADMIN_MENU_GROUPS.map((g) => (
        <Box key={g.group} sx={{ mt: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, borderBottom: "1px solid #3a4a6b", pb: 0.5, mb: 1 }}>
            <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "13px", flex: 1 }}>{g.group}</Typography>
            {g.items.length > 1 && (<>
              <Button size="small" onClick={() => setGroup(g.items, true)} sx={{ ...btn, color: "#3ddc5a", border: "1px solid #3ddc5a" }}>Select All</Button>
              <Button size="small" onClick={() => setGroup(g.items, false)} sx={{ ...btn, color: "#ff8a65", border: "1px solid #ff8a65" }}>Clear All</Button>
            </>)}
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }, gap: 0.5 }}>
            {g.items.map((it) => {
              const on = !hidden.includes(it.key);
              return (
                <Box
                  key={it.key}
                  onClick={() => toggle(it)}
                  sx={{ display: "flex", alignItems: "center", cursor: "pointer", border: "1px solid #223344", bgcolor: on ? "rgba(61,220,90,0.08)" : "transparent", pr: 1, "&:hover": { borderColor: "#4B90FC" } }}
                >
                  <Checkbox size="small" checked={on} sx={{ color: "#8faac8", "&.Mui-checked": { color: "#3ddc5a" }, p: 0.6 }} />
                  <Typography sx={{ fontSize: "12px", color: on ? "#ffffff" : "#8faac8", fontWeight: on ? "bold" : "normal" }}>{it.text}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}

      {/* USER permissions: which user accounts may use these Check Out actions */}
      <Box sx={{ mt: 3 }}>
        <Box sx={{ borderBottom: "1px solid #3a4a6b", pb: 0.5, mb: 1 }}>
          <Typography sx={{ color: "#ffd700", fontWeight: "bold", fontSize: "13px" }}>USER PERMISSIONS (CHECK OUT)</Typography>
          <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>
            Tick a user name = that USER account can use the action. ADMIN and SUPERADMIN can always use them.
          </Typography>
        </Box>
        {USER_PERM_ITEMS.map((perm) => (
          <Box key={perm.key} sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, py: 0.6, borderBottom: "1px solid #1c2b4d" }}>
            <Typography sx={{ color: "#fff", fontWeight: "bold", fontSize: "12px", width: "280px" }}>{perm.text}</Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, flex: 1 }}>
              {users.length === 0 ? (
                <Typography sx={{ fontSize: "12px", color: "#8faac8" }}>No USER accounts</Typography>
              ) : users.map((name) => {
                const on = (userPerms[perm.key] || []).includes(name);
                return (
                  <Box key={name} onClick={() => toggleUser(perm, name)}
                    sx={{ display: "flex", alignItems: "center", cursor: "pointer", border: "1px solid #223344", bgcolor: on ? "rgba(61,220,90,0.08)" : "transparent", pr: 1.2, minWidth: "120px", "&:hover": { borderColor: "#4B90FC" } }}>
                    <Checkbox size="small" checked={on} sx={{ color: "#8faac8", "&.Mui-checked": { color: "#3ddc5a" }, p: 0.6 }} />
                    <Typography sx={{ fontSize: "12px", color: on ? "#ffffff" : "#8faac8", fontWeight: on ? "bold" : "normal" }}>{name}</Typography>
                  </Box>
                );
              })}
            </Box>
            {users.length > 1 && (<>
              <Button size="small" onClick={() => setPermAll(perm, true)} sx={{ ...btn, color: "#3ddc5a", border: "1px solid #3ddc5a" }}>Select All</Button>
              <Button size="small" onClick={() => setPermAll(perm, false)} sx={{ ...btn, color: "#ff8a65", border: "1px solid #ff8a65" }}>Clear All</Button>
            </>)}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
