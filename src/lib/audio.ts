// Featured single-track configuration served directly from the local app asset (no external streaming / no filtering)

export interface FeaturedTrack {
  title: string;
  artist: string;
  audioUrl: string;
  coverUrl: string;
}

export const FEATURED_TRACK: FeaturedTrack = {
  title: 'The End of the World',
  artist: 'Sienna Spiro',
  audioUrl: '/assets/aistudio/SIENNA_SPIRO_-_The_End_Of_The_World_From_Avengers_ef313c51.m4a',
  coverUrl: '/api/music/cover',
};
