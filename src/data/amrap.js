// At-home ab finisher: as many rounds as possible in 20 minutes. No equipment, just a mat.
export const ABS_AMRAP = {
  id: 'abs20',
  name: 'Abs AMRAP',
  mins: 20,
  moves: [
    { n: 20, name: 'Suitcases', cue: 'On your back. Crunch knees and chest together, then reach out long without touching down.' },
    { n: 20, name: 'Leg lifts', cue: 'Legs straight, lower slow, lower back glued to the mat.' },
    { n: 20, name: 'Scissor kicks', cue: 'Legs low, small fast crosses, back stays flat.' },
    { n: 20, name: 'Criss cross', cue: 'Elbow to the opposite knee. Turn from the ribs, not the neck.' },
    { n: 20, name: 'Reverse crunches', cue: 'Curl the hips off the mat, lower them slow.' },
    { n: 10, name: 'Mountain climbers', cue: 'Strong plank, drive the knees to the chest, hips level.' },
    { n: 10, name: 'Wide mountain climbers', cue: 'Knee to the outside of the same elbow. Stay low.' },
    { n: 10, name: "Spider-Mans", cue: 'Plank, knee to the same-side elbow, slow and controlled.' },
  ],
  // Body map credit per full round, in sets.
  perRound: { abs: 2, obliques: 1 },
};
