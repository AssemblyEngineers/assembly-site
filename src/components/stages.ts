export interface Stage {
  name: string;
  color: 'building' | 'ground' | 'bridge' | 'grass' | 'stone';
  caption: string;
  image: string;
  alt: string;
}
