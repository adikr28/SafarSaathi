
import "./OceanVisualizer.css";

export default function OceanVisualizer({ status = "idle" }) {
  if (status !== "listening" && status !== "speaking") {
    return null;
  }

  return (
    <div className={`ocean-scene ${status}`}>
      <div className="ocean-halo" />

      <div className="ocean-orb">
        <div className="ocean-depth" />

        <div className="ocean-surface surface-back">
          <div className="foam foam-back" />
        </div>

        <div className="ocean-surface surface-middle">
          <div className="foam foam-middle" />
        </div>

        <div className="ocean-surface surface-front">
          <div className="foam foam-front" />
        </div>

        <div className="ocean-reflection" />
        <div className="orb-glass" />
      </div>

      <div className="ocean-caption">
        {status === "listening"
          ? "Listening to your journey..."
          : "SafarSaathi is speaking..."}
      </div>
    </div>
  );
}
