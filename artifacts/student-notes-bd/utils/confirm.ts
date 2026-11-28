import { Alert, Platform } from "react-native";

export function showMessage(title: string, message: string) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    return;
  }

  Alert.alert(title, message);
}

export function confirmDestructiveAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
) {
  const confirm = () => {
    void onConfirm();
  };

  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) confirm();
    return;
  }

  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: confirm },
  ]);
}