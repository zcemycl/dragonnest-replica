import type { Step, Tint } from "../types";
import type { GameHost } from "./host";
import { stepMelee1 } from "./steps-melee-1";
import { stepMelee2 } from "./steps-melee-2";
import { stepArcher } from "./steps-archer";
import { stepHoly1 } from "./steps-holy-1";
import { stepHolyBeam } from "./steps-holy-beam";
import { stepHoly2 } from "./steps-holy-2";
import { stepHoly3 } from "./steps-holy-3";
import { stepHoly4 } from "./steps-holy-4";

export function step(self: GameHost, s: Step, t: Tint) {
  switch (s.kind) {
    case "spin":
      stepMelee1(self, s, t);
      break;
    case "blow":
      stepMelee1(self, s, t);
      break;
    case "charge":
      stepMelee1(self, s, t);
      break;
    case "leap":
      stepMelee2(self, s, t);
      break;
    case "waves":
      stepMelee2(self, s, t);
      break;
    case "guard":
      stepMelee2(self, s, t);
      break;
    case "sniper":
      stepArcher(self, s, t);
      break;
    case "rain":
      stepArcher(self, s, t);
      break;
    case "shower":
      stepArcher(self, s, t);
      break;
    case "drill":
      stepArcher(self, s, t);
      break;
    case "dive":
      stepArcher(self, s, t);
      break;
    case "soar":
      stepArcher(self, s, t);
      break;
    case "flipkick":
      stepArcher(self, s, t);
      break;
    case "ward":
      stepHoly1(self, s, t);
      break;
    case "beacon":
      stepHoly1(self, s, t);
      break;
    case "channel":
      stepHoly1(self, s, t);
      break;
    case "beam":
      stepHolyBeam(self, s, t);
      break;
    case "meteor":
      stepHoly2(self, s, t);
      break;
    case "nova":
      stepHoly2(self, s, t);
      break;
    case "sanctum":
      stepHoly2(self, s, t);
      break;
    case "cross":
      stepHoly2(self, s, t);
      break;
    case "fan":
      stepHoly2(self, s, t);
      break;
    case "explode":
      stepHoly2(self, s, t);
      break;
    case "vortex":
      stepHoly2(self, s, t);
      break;
    case "volley":
      stepHoly3(self, s, t);
      break;
    case "roller":
      stepHoly3(self, s, t);
      break;
    case "flurry":
      stepHoly3(self, s, t);
      break;
    case "pillars":
      stepHoly4(self, s, t);
      break;
    case "tornado":
      stepHoly4(self, s, t);
      break;
    case "finisher":
      stepHoly4(self, s, t);
      break;
  }
}
