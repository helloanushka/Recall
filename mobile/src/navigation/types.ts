
export type Memory = {
  id: number;
  title: string;
  story: string | null;
  memory_date: string;
  location: string | null;
};

export type RootStackParamList = {
  Main: undefined;
  AddMemory: undefined;
  MemoryDetail: {
    memory: Memory;
  };
};
