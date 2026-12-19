export interface GorunumProps {
  secenekler: any;
  kullaniciAc: (id: number) => void;
  veriDegisti: () => void;
  surum: number;
  paket: number | null;
  paketSec: (p: number | null) => void;
}
