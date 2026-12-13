// Link frames for the playground's URDF arms: each one is the pose of a link
// after its joint rotation, expressed in the base frame. These are the URDF's
// own link frames (what the mesh is attached to), not Craig's DH frames.

export type Vec3 = [number, number, number];

/** Origin and unit axes (the columns of the rotation) of a frame in the base frame. */
export interface LinkFrame {
  o: Vec3;
  x: Vec3;
  y: Vec3;
  z: Vec3;
}

/** The frame described by a row-major 4×4 homogeneous transform. */
export function frameOf(T: readonly number[]): LinkFrame {
  return {
    o: [T[3], T[7], T[11]],
    x: [T[0], T[4], T[8]],
    y: [T[1], T[5], T[9]],
    z: [T[2], T[6], T[10]],
  };
}

/** The frame as a nested 4×4 homogeneous transform (rows), for display. */
export function frameMatrix(f: LinkFrame): number[][] {
  return [
    [f.x[0], f.y[0], f.z[0], f.o[0]],
    [f.x[1], f.y[1], f.z[1], f.o[1]],
    [f.x[2], f.y[2], f.z[2], f.o[2]],
    [0, 0, 0, 1],
  ];
}

/** The frame of a nested (row-major) 4×4 homogeneous transform, as the shared kernel returns. */
export function frameFromMat4(T: readonly (readonly number[])[]): LinkFrame {
  return {
    o: [T[0][3], T[1][3], T[2][3]],
    x: [T[0][0], T[1][0], T[2][0]],
    y: [T[0][1], T[1][1], T[2][1]],
    z: [T[0][2], T[1][2], T[2][2]],
  };
}
