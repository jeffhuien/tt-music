import { useState } from "react";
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
  // 歌曲一屏就放得下，列表不用滚动
  const [fits, setFits] = useState(false);

  return (
    <Sheet title="播放队列" count={queue.length} onClose={onClose}>
      <FlatList
        // initialScrollIndex 前面的行要等列表滚动后才渲染，不用滚动时会一直空着，所以改为从第一首开始。
        // 这个值只在挂载时生效，换 key 让列表重新挂载
        key={fits ? "fits" : "scrolls"}
        data={queue}
        keyExtractor={entityKey}
        windowSize={LIST_WINDOW}
        initialScrollIndex={fits ? 0 : Math.max(0, index - 2)}
        // 加 1 是因为量出的高度会按像素取整，可能略小于实际
        onLayout={({ nativeEvent }) =>
          setFits(nativeEvent.layout.height + 1 >= queue.length * ROW_HEIGHT)
        }
        getItemLayout={(_, i) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * i, index: i })}
        renderItem={({ item, index: i }) => (
          <TrackRow track={item} current={i === index} onPress={() => playAt(i)} />
        )}
      />
    </Sheet>
  );
}
