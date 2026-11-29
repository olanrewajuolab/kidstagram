import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  characters,
  contentText,
  newScene,
  quickLines,
  readContent,
  showBackgrounds,
  type ProjectContent,
  type ShowBackground,
  type ShowContent,
  type ShowScene,
} from '@/lib/content';
import { ageBand } from '@/lib/age';
import { useAuth } from '@/lib/auth';
import { advance, missionStatus } from '@/lib/builder';
import { advanceStory, moods, storyParts, storyStatus, type Mood, type ShowTool, type StoryPart } from '@/lib/story';
import { findTextProblem, problemMessages } from '@/lib/moderation';
import type { Project } from '@/lib/types';
import { GameSettings, LevelEditor, MissionCard, RuleEditor } from './game-builder';
import { GamePlayer } from './game-player';
import { Body, Button, Card, Chip, ErrorText, Heading, Row } from './kit';
import { ShowPlayer } from './show-player';
import { colors, radius, space } from './theme';

type Props = {
  project: Project;
  canEdit: boolean;
  onSave: (content: ProjectContent) => Promise<void>;
};

/** The "build it" area of a project: play it, and (for the owner and helpers) change it. */
export function ProjectMaker({ project, canEdit, onSave }: Props) {
  const [content, setContent] = useState<ProjectContent>(() => readContent(project.kind, project.content));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setContent(readContent(project.kind, project.content));
    setDirty(false);
  }, [project.id, project.kind, project.content]);

  const { profile } = useAuth();
  const band = profile?.birth_month ? ageBand(profile.birth_month) : 'middle';
  const game = content.type === 'game' ? content : null;
  const status = game ? missionStatus(band, game) : null;
  const show = content.type === 'show' ? content : null;
  const story = show ? storyStatus(band, show) : null;

  // Every change ticks off any mission it completes. Finishing a mission saves straight away.
  const apply = (next: ProjectContent) => {
    let finished = false;
    if (next.type === 'game') {
      const progress = advance(band, next);
      finished = progress.done.length > next.progress.done.length;
      next = { ...next, progress };
    } else {
      const progress = advanceStory(band, next);
      finished = progress.done.length > next.progress.done.length;
      next = { ...next, progress };
    }
    setContent(next);
    setDirty(true);
    setSaved(false);
    if (finished) void save(next);
  };

  // Building something new means it needs testing again.
  const change = (next: ProjectContent) =>
    apply(next.type === 'game' ? { ...next, progress: { ...next.progress, won: false } } : { ...next, progress: { ...next.progress, watched: false } });

  const onWatched = () => {
    if (show && canEdit) apply({ ...show, progress: { ...show.progress, watched: true } });
  };

  const onWin = () => {
    if (game && canEdit) apply({ ...game, progress: { ...game.progress, won: true } });
  };

  const save = async (c: ProjectContent = content) => {
    setError(null);
    const problem = findTextProblem(contentText(c));
    if (problem) return setError(problemMessages[problem]);
    try {
      await onSave(c);
      setDirty(false);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      {canEdit && game && status && <MissionCard status={status} state={game} />}
      {canEdit && show && story && (
        <MissionCard
          status={story}
          state={show}
          doneTitle="🏆 You're a storyteller!"
          doneText="You finished every mission. Keep improving your show, and share it with your friends when you're ready."
        />
      )}
      <Heading>{content.type === 'game' ? '🎮 Play the game' : '🎬 Watch the show'}</Heading>
      {content.type === 'game' ? <GamePlayer game={content} onWin={canEdit ? onWin : undefined} /> : <ShowPlayer show={content} onEnd={canEdit ? onWatched : undefined} />}

      {canEdit && (
        <>
          <Heading>🛠️ Build it</Heading>
          {game && status ? (
            <>
              <Card>
                <LevelEditor game={game} status={status} onChange={change} />
              </Card>
              <RuleEditor game={game} status={status} onChange={change} />
              <Card>
                <GameSettings game={game} status={status} onChange={change} />
              </Card>
            </>
          ) : content.type === 'show' ? (
            <ShowEditor show={content} tools={story?.tools ?? new Set()} onChange={change} />
          ) : null}
          <ErrorText message={error} />
          <Button label={dirty ? '💾 Save my changes' : saved ? '✅ Saved!' : '💾 Saved'} onPress={() => save()} disabled={!dirty} />
        </>
      )}
    </View>
  );
}

function ShowEditor({ show, tools, onChange }: { show: ShowContent; tools: Set<ShowTool>; onChange: (s: ShowContent) => void }) {
  const setScene = (i: number, scene: ShowScene) => onChange({ ...show, scenes: show.scenes.map((s, j) => (j === i ? scene : s)) });
  const removeScene = (i: number) => onChange({ ...show, scenes: show.scenes.filter((_, j) => j !== i) });
  const moveScene = (i: number, d: -1 | 1) => {
    const scenes = [...show.scenes];
    [scenes[i], scenes[i + d]] = [scenes[i + d], scenes[i]];
    onChange({ ...show, scenes });
  };

  return (
    <View style={{ gap: space.md }}>
      {show.scenes.map((scene, i) => (
        <Card key={scene.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.sceneTitle}>Scene {i + 1}</Text>
            <Row>
              {i > 0 && <Chip label="⬆️" onPress={() => moveScene(i, -1)} />}
              {i < show.scenes.length - 1 && <Chip label="⬇️" onPress={() => moveScene(i, 1)} />}
              {show.scenes.length > 1 && <Chip label="🗑️ Remove" onPress={() => removeScene(i)} />}
            </Row>
          </Row>
          {tools.has('parts') && (
            <>
              <Text style={styles.label}>Which part of the story is this?</Text>
              <Row>
                {(Object.keys(storyParts) as StoryPart[])
                  .filter((p) => p !== 'twist' || tools.has('twist'))
                  .map((p) => (
                    <Chip
                      key={p}
                      label={storyParts[p]}
                      selected={scene.part === p}
                      onPress={() => setScene(i, { ...scene, part: scene.part === p ? undefined : p })}
                    />
                  ))}
              </Row>
            </>
          )}
          <Text style={styles.label}>Background</Text>
          <Row>
            {(Object.keys(showBackgrounds) as ShowBackground[]).map((b) => (
              <Chip key={b} label={showBackgrounds[b].label} selected={scene.background === b} onPress={() => setScene(i, { ...scene, background: b })} />
            ))}
          </Row>
          {tools.has('narration') && (
            <TextInput
              value={scene.narration ?? ''}
              onChangeText={(v) => setScene(i, { ...scene, narration: v })}
              placeholder="📖 Narrator: Once upon a time…"
              placeholderTextColor="#9AA0B8"
              maxLength={120}
              style={styles.input}
              accessibilityLabel={`Narrator in scene ${i + 1}`}
            />
          )}
          {scene.characters.map((ch, c) => {
            const setChar = (next: typeof ch) =>
              setScene(i, { ...scene, characters: scene.characters.map((x, k) => (k === c ? next : x)) });
            return (
              <View key={c} style={styles.character}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={styles.label}>Character {c + 1}</Text>
                  {scene.characters.length > 1 && (
                    <Chip label="✖️" onPress={() => setScene(i, { ...scene, characters: scene.characters.filter((_, k) => k !== c) })} />
                  )}
                </Row>
                <Row>
                  {characters.map((e) => (
                    <Pressable
                      key={e}
                      accessibilityRole="button"
                      accessibilityLabel={`Character ${e}`}
                      onPress={() => setChar({ ...ch, emoji: e })}
                      style={[styles.emojiSmall, ch.emoji === e && styles.emojiOn]}>
                      <Text style={{ fontSize: 22 }}>{e}</Text>
                    </Pressable>
                  ))}
                </Row>
                <TextInput
                  value={ch.line}
                  onChangeText={(v) => setChar({ ...ch, line: v })}
                  placeholder="What do they say?"
                  placeholderTextColor="#9AA0B8"
                  maxLength={80}
                  style={styles.input}
                  accessibilityLabel={`What character ${c + 1} says in scene ${i + 1}`}
                />
                {tools.has('moods') && (
                  <Row>
                    {(Object.keys(moods) as Mood[]).map((m) => (
                      <Pressable
                        key={m}
                        accessibilityRole="button"
                        accessibilityLabel={`Feeling ${m} for character ${c + 1} in scene ${i + 1}`}
                        onPress={() => setChar({ ...ch, mood: ch.mood === m ? undefined : m })}
                        style={[styles.emojiSmall, ch.mood === m && styles.emojiOn]}>
                        <Text style={{ fontSize: 20 }}>{moods[m]}</Text>
                      </Pressable>
                    ))}
                  </Row>
                )}
                <Row>
                  {quickLines.map((l) => (
                    <Pressable key={l} onPress={() => setChar({ ...ch, line: l })} style={styles.quick} accessibilityRole="button">
                      <Text style={styles.quickText}>{l}</Text>
                    </Pressable>
                  ))}
                </Row>
              </View>
            );
          })}
          {scene.characters.length < 3 && (
            <Button
              label="➕ Add a character"
              variant="secondary"
              onPress={() => setScene(i, { ...scene, characters: [...scene.characters, { emoji: '🐶', line: '' }] })}
            />
          )}
        </Card>
      ))}
      {show.scenes.length < 12 ? (
        <Button label="➕ Add a scene" variant="secondary" onPress={() => onChange({ ...show, scenes: [...show.scenes, newScene()] })} />
      ) : (
        <Body muted>That's the most scenes for one show.</Body>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '800', color: colors.text },
  sceneTitle: { fontSize: 18, fontWeight: '900', color: colors.primary },
  emoji: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  emojiSmall: { width: 40, height: 40, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  emojiOn: { borderColor: colors.primary, backgroundColor: colors.softPurple },
  input: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: colors.text },
  character: { gap: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.bg },
  quick: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.softPurple },
  quickText: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
