import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';

const KEY = '@borsaai_device_id';

function generateId() {
  return `device_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export function useDeviceId() {
  const [deviceId, setDeviceId] = useState(null);

  useEffect(() => {
    (async () => {
      let id = await AsyncStorage.getItem(KEY);
      if (!id) {
        id = Device.osBuildId || generateId();
        await AsyncStorage.setItem(KEY, id);
      }
      setDeviceId(id);
    })();
  }, []);

  return deviceId;
}
