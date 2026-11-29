// Show missions: kids learn how stories work (characters, beginning-problem-solution-ending,
// places, feelings, a narrator) by building their own show one mission at a time.

import type { AgeBand } from './age';

export type StoryPart = 'start' | 'problem' | 'twist' | 'fix' | 'end';
export const storyParts: Record<StoryPart, string> = {
  start: '🌱 Beginning',
  problem: '⚡ Problem',
  twist: '🔄 Twist',
  fix: '💡 Solution',
  end: '🏁 Ending',
};

export type Mood = 'happy' | 'sad' | 'surprised' | 'angry' | 'scared' | 'silly';
export const moods: Record<Mood, string> = {
  happy: '😀',
  sad: '😢',
  surprised: '😮',
  angry: '😠',
  scared: '😨',
  silly: '🤪',
};

/** Only what the missions need to look at (kept separate from content.ts so tests can load it alone). */
export type StoryState = {
  scenes: {
    background: string;
    part?: StoryPart;
    narration?: string;
    characters: { line: string; mood?: Mood }[];
  }[];
  progress: { watched: boolean; done: string[] };
};

export type ShowTool = 'parts' | 'moods' | 'narration' | 'twist';

export type StoryMission = {
  id: string;
  title: string;
  steps: { text: string; done: (s: StoryState) => boolean }[];
  unlocks?: ShowTool[];
  bands: AgeBand[];
  tip?: string;
};

const all: AgeBand[] = ['little', 'middle', 'teen'];
const older: AgeBand[] = ['middle', 'teen'];
const partIndex = (s: StoryState, p: StoryPart) => s.scenes.findIndex((sc) => sc.part === p);
const has = (s: StoryState, p: StoryPart) => partIndex(s, p) >= 0;
const watched = { text: 'Watch your show all the way to The End', done: (s: StoryState) => s.progress.watched };

export const STORY_MISSIONS: StoryMission[] = [
  {
    id: 'cast',
    title: 'Meet your characters',
    bands: all,
    steps: [
      { text: 'Put 2 characters in scene 1', done: (s) => (s.scenes[0]?.characters.length ?? 0) >= 2 },
      { text: 'Give each of them something to say', done: (s) => (s.scenes[0]?.characters ?? []).length >= 2 && s.scenes[0].characters.every((c) => c.line.trim()) },
    ],
    tip: 'Every story needs characters. Who is your story about?',
  },
  { id: 'watch1', title: 'Watch your show', bands: all, steps: [watched], tip: 'Show makers watch their shows to check they make sense.' },
  {
    id: 'story',
    title: 'Beginning, problem, ending',
    unlocks: ['parts'],
    bands: all,
    steps: [
      { text: 'Make at least 3 scenes', done: (s) => s.scenes.length >= 3 },
      { text: 'Label one scene 🌱 Beginning', done: (s) => has(s, 'start') },
      { text: 'Label one scene ⚡ Problem: something goes wrong!', done: (s) => has(s, 'problem') },
      { text: 'Label one scene 🏁 Ending', done: (s) => has(s, 'end') },
    ],
    tip: 'Good stories have a problem. What goes wrong for your characters?',
  },
  {
    id: 'fix',
    title: 'Solve the problem',
    bands: all,
    steps: [
      { text: 'Label a scene 💡 Solution after the problem', done: (s) => has(s, 'fix') && partIndex(s, 'fix') > partIndex(s, 'problem') },
      { text: 'Put the 🏁 Ending scene last', done: (s) => s.scenes[s.scenes.length - 1]?.part === 'end' },
    ],
    tip: 'How do your characters fix the problem? Use the ⬆️ ⬇️ buttons to put scenes in order.',
  },
  {
    id: 'places',
    title: 'Go somewhere new',
    bands: all,
    steps: [{ text: 'Use 2 different backgrounds in your show', done: (s) => new Set(s.scenes.map((sc) => sc.background)).size >= 2 }],
    tip: 'Where does each part of your story happen?',
  },
  {
    id: 'feelings',
    title: 'Show feelings',
    unlocks: ['moods'],
    bands: all,
    steps: [
      { text: 'Give a character a feeling', done: (s) => s.scenes.some((sc) => sc.characters.some((c) => c.mood)) },
      { text: 'Use 2 different feelings in your show', done: (s) => new Set(s.scenes.flatMap((sc) => sc.characters.map((c) => c.mood).filter(Boolean))).size >= 2 },
    ],
    tip: 'How do your characters feel when the problem happens? And at the end?',
  },
  { id: 'watch2', title: 'Watch your story', bands: all, steps: [watched], tip: 'Does it make sense from beginning to end?' },
  {
    id: 'narrator',
    title: 'Add a narrator',
    unlocks: ['narration'],
    bands: older,
    steps: [
      { text: 'Use the narrator in scene 1 to say where and when the story starts', done: (s) => Boolean(s.scenes[0]?.narration?.trim()) },
      { text: 'Use the narrator in one more scene', done: (s) => s.scenes.filter((sc) => sc.narration?.trim()).length >= 2 },
    ],
    tip: 'A narrator tells the audience things the characters don\'t say, like "Later that night…"',
  },
  {
    id: 'bigger',
    title: 'Build a bigger story',
    bands: older,
    steps: [
      { text: 'Make at least 5 scenes', done: (s) => s.scenes.length >= 5 },
      { text: 'Every scene has someone speaking', done: (s) => s.scenes.every((sc) => sc.characters.some((c) => c.line.trim())) },
    ],
  },
  {
    id: 'twist',
    title: 'Add a twist',
    unlocks: ['twist'],
    bands: ['teen'],
    steps: [
      {
        text: 'Label a scene 🔄 Twist between the problem and the solution',
        done: (s) => has(s, 'twist') && partIndex(s, 'twist') > partIndex(s, 'problem') && partIndex(s, 'twist') < partIndex(s, 'fix'),
      },
    ],
    tip: 'A twist is a surprise that changes everything. What will the audience not expect?',
  },
  { id: 'final', title: 'Watch your finished show', bands: older, steps: [watched] },
];

export function storyMissionsFor(band: AgeBand) {
  return STORY_MISSIONS.filter((m) => m.bands.includes(band));
}

const doneNow = (m: StoryMission, s: StoryState) => m.steps.every((st) => st.done(s));

export function storyStatus(band: AgeBand, s: StoryState) {
  const list = storyMissionsFor(band);
  let current = list.findIndex((m) => !s.progress.done.includes(m.id));
  const allDone = current === -1;
  if (allDone) current = list.length;
  const tools = new Set<ShowTool>();
  for (const m of list.slice(0, current + 1)) m.unlocks?.forEach((t) => tools.add(t));
  return { list, current, allDone, mission: allDone ? null : list[current], tools };
}

export function advanceStory(band: AgeBand, s: StoryState): StoryState['progress'] {
  const done = [...s.progress.done];
  for (const m of storyMissionsFor(band)) {
    if (done.includes(m.id)) continue;
    if (!doneNow(m, s)) break;
    done.push(m.id);
  }
  return done.length === s.progress.done.length ? s.progress : { ...s.progress, done };
}
