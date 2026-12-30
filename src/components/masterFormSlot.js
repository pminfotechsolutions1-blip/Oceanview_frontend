import { createContext } from "react";

// Masters page: a place at the top right (beside the master buttons) where a master can show its form.
// slot = the DOM box to portal the form into; setActive(true/false) tells the page a form is open.
export const MasterFormSlot = createContext({ slot: null, setActive: () => {} });
