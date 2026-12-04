import dayjs, { now } from "@/plugins/dayjs";
import Snackbar from "@/plugins/snackbar";
import { EVENT_TYPE } from "@/constants";
import EventBus from "./event-bus";
import logo from "@/assets/logo.svg";

const delay = 3 * 1000;

const welcome = () => {
  // Don't show welcome when in intro mode
  if (new URLSearchParams(window.location.search).get("intro")) return;

  const latestWelcome = localStorage.getItem("latestWelcome");

  let recruit;
  if (!dayjs(latestWelcome).isValid()) {
    recruit = true;
  } else if (now().diff(latestWelcome, "week") > 1) {
    recruit = false;
  }

  localStorage.setItem("latestWelcome", now().toJSON());
  if (recruit === undefined) return;

  if (!recruit) {
    return Snackbar.show({
      text: "Welcome back! So glad you're back, we missed you!",
      pos: "top-center"
    });
  }

  Snackbar.show({
    text: `
      <div class="achievement-top">
        <p>Welcome!</p>
      </div>
      It's a pleasure and an honor to have you join the hunt!
      <i class="fal fa-grin-hearts"></i>
      <br/>
      <h3>Let the QR-Hunt begin! <i class="fas fa-helmet-battle"></i> <i class="fas fa-fist-raised"></i></h3>
      <img width='25%' src="${logo}"/>
    `,
    textColor: "black",
    actionText: "enter <i class='far fa-swords'></i>",
    actionTextColor: "white",
    backgroundColor: "rgba(36,36,36,0.9)",
    duration: 0,
    pos: undefined,
    customClass: "achievement-popup",
    onActionClick: () => Snackbar.close()
  });
};

EventBus.$on(EVENT_TYPE.AUTH_CHANGE, ({ isAuthenticated }) => {
  if (isAuthenticated) {
    setTimeout(welcome, delay);
  }
});
