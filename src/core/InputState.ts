export interface InputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  sneak: boolean;
  aimX: number;
  aimZ: number;
  fireDown: boolean;
  firePressed: boolean;
  dashPressed: boolean;
  reloadPressed: boolean;
  interactPressed: boolean;
  geneLockPressed: boolean;
  switchWeaponPressed: boolean;
  skillPressed: boolean;
  consumableSlotPressed: 0 | 1 | 2 | 3 | null;
}

export function createEmptyInput(): InputState {
  return {
    moveX: 0,
    moveZ: 0,
    sneak: false,
    aimX: 0,
    aimZ: 0,
    fireDown: false,
    firePressed: false,
    dashPressed: false,
    reloadPressed: false,
    interactPressed: false,
    geneLockPressed: false,
    switchWeaponPressed: false,
    skillPressed: false,
    consumableSlotPressed: null,
  };
}

export function clearOneShotInputs(input: InputState): void {
  input.firePressed = false;
  input.dashPressed = false;
  input.reloadPressed = false;
  input.interactPressed = false;
  input.geneLockPressed = false;
  input.switchWeaponPressed = false;
  input.skillPressed = false;
  input.consumableSlotPressed = null;
}
