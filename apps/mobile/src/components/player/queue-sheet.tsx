import { FlatList } from "react-native";

import { Sheet } from "@/components/sheet";
import { TrackRow } from "@/components/track-row";
import { LIST_WINDOW } from "@/lib/list-window";
import { entityKey } from "@/music/use-pages";
import { playAt, usePlayer } from "@/player/player";

const ROW_HEIGHT = 64;

/** 播放队列，打开时滚动到正在播放的歌 */
export function QueueSheet({ onClose }: { onClose: () => void }) {
  const { queue, index } = usePlayer();

  return (
    <Sheet title="播放队列" count={queue.length} onClose={onClose}>
      <FlatList
        data={queue}
        keyExtractor={entityKey}
        windowSize={LIST_WINDOW}
        initialScrollIndex={Math.max(0, index - 2)}
        getItemLayout={(_, i) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * i, index: i })}
        renderItem={({ item, index: i }) => (
          <TrackRow track={item} current={i === index} onPress={() => playAt(i)} />
        )}
      />
    </Sheet>
  );
}
