import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { useCallback, useEffect, useState } from "react";

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [isChecking, setIsChecking]   = useState<boolean>(true);

  const applyState = useCallback((state: NetInfoState) => {
    setIsConnected(state.isConnected === true && state.isInternetReachable !== false);
    setIsChecking(false);
  }, []);

  const refresh = useCallback(async () => {
    setIsChecking(true);
    try {
      applyState(await NetInfo.fetch());
    } catch {
      setIsConnected(false);
      setIsChecking(false);
    }
  }, [applyState]);

  useEffect(() => {
    void refresh();

    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      applyState(state);
    });

    return unsubscribe;
  }, [applyState, refresh]);

  return { isConnected, isChecking, refresh };
}
