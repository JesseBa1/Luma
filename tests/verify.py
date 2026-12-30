from pathlib import Path
import json
import cv2
import numpy as np

log = Path("test-profile/Luma.log").read_text(encoding="utf-8-sig")
metadata = [json.loads(line.split("editor info ")[1]) for line in log.splitlines() if "editor info " in line]
assert [row[0] for row in metadata] == list(range(1, 117))
for index, name, src, effect, secs, w, h in metadata:
    assert secs in (12, 16, 24, 36)
    assert w > 0 and h > 0
    frames = []
    for n, shape in enumerate([(360,640), (360,640), (540,960), (480,270), (360,840),
                               (600,960), (540,960), (360,640), (360,640), (288,512)]):
        frame = cv2.imread(f"frame-{index}{n}.jpg")
        assert frame is not None and frame.shape[:2] == shape, (name, n)
        assert frame.std() > 1, (name, n)
        frames.append(frame)
    assert np.array_equal(frames[0], frames[1]), f"Loop does not close for {name}"
print("Verified 116 scenes and loop boundaries")
