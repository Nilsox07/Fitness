// Kamera-Ansichten (Chromium mit --use-fake-device-for-media-stream). ?which=scan → Barcode, sonst Essensfoto.
import { show } from '../shell'
import { FoodCamera } from '../../../src/components/camera/FoodCamera'
import { BarcodeScanner } from '../../../src/components/BarcodeScanner'

const scan = new URLSearchParams(location.search).get('which') === 'scan'
show(
  scan ? (
    <BarcodeScanner onDetected={() => {}} onClose={() => {}} />
  ) : (
    <FoodCamera onCapture={() => {}} onClose={() => {}} />
  ),
)
