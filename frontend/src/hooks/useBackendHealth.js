import { useEffect, useState } from "react";
import { getHealthStatus } from "../services/api.js";

export function useBackendHealth() {
  const [state, setState] = useState({
    status: "checking",
    label: "Checking API",
  });

  useEffect(() => {
    const controller = new AbortController();

    getHealthStatus(controller.signal)
      .then((data) => {
        if (data?.status === "ok") {
          setState({ status: "ok", label: "API connected" });
        } else {
          setState({ status: "offline", label: "API unexpected response" });
        }
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setState({ status: "offline", label: "API offline" });
      });

    return () => controller.abort();
  }, []);

  return state;
}
