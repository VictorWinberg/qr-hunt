import { defineStore } from "pinia";

export const usePopupStore = defineStore("popup", {
  state: () => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    popup: false as any
  }),
  actions: {
    setPopup(value) {
      this.popup = value;
    }
  }
});
