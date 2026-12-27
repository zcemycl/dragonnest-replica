import type { Look, WeaponKind } from "../types";
import type * as THREE from "three";
import {
  weapon_bow,
  weapon_greatsword,
  weapon_mace,
  weapon_staff,
} from "./weapons-a";
import {
  weapon_cannon,
  weapon_chakram,
  weapon_daggers,
  weapon_gauntlets,
  weapon_katana,
  weapon_lance,
} from "./weapons-b";

/** Weapons are modelled point-up along +Y with the grip at the origin. */
export function weaponGeometry(
  kind: WeaponKind,
  l: Look,
): { main: THREE.BufferGeometry; off?: THREE.BufferGeometry } {
  switch (kind) {
    case "greatsword":
      return weapon_greatsword(l);
    case "staff":
      return weapon_staff(l);
    case "bow":
      return weapon_bow(l);
    case "mace":
      return weapon_mace(l);
    case "cannon":
      return weapon_cannon(l);
    case "chakram":
      return weapon_chakram(l);
    case "daggers":
      return weapon_daggers(l);
    case "lance":
      return weapon_lance(l);
    case "gauntlets":
      return weapon_gauntlets(l);
    case "katana":
      return weapon_katana(l);
  }
}
