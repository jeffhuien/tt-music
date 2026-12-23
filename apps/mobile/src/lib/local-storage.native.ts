// 手机端没有 localStorage，由 expo-sqlite 提供
import "expo-sqlite/localStorage/install";

export const getStorage = () => localStorage;
