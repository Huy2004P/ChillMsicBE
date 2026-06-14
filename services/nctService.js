const axios = require('axios');

// Configure axios client for graph.nhaccuatui.com API
const client = axios.create({
  baseURL: 'https://graph.nhaccuatui.com/api',
  headers: {
    'Content-Type': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://www.nhaccuatui.com/',
  },
  timeout: 10000, // 10 seconds timeout
});

/**
 * Helper function to extract stream URL from streamURL array.
 * Prioritizes 320kbps/lossless or 128kbps based on qualityPreference.
 */
function getStreamUrl(streamURL, qualityPreference) {
  if (!Array.isArray(streamURL) || streamURL.length === 0) {
    return '';
  }
  
  let chosen;
  if (qualityPreference === 'standard') {
    // Standard quality: seek 128kbps first, fallback to 320kbps, then any
    chosen = streamURL.find(s => s.type === '128' && s.stream);
    if (!chosen) {
      chosen = streamURL.find(s => s.type === '320' && s.stream);
    }
  } else {
    // High / Lossless: seek 320kbps first, fallback to 128kbps, then any
    chosen = streamURL.find(s => s.type === '320' && s.stream);
    if (!chosen) {
      chosen = streamURL.find(s => s.type === '128' && s.stream);
    }
  }

  if (!chosen) {
    chosen = streamURL.find(s => s.stream);
  }
  return chosen ? chosen.stream : '';
}

/**
 * Decrypts RC4 hex encoded lyrics from NhacCuaTui.
 */
function rc4Decrypt(key, ciphertextHex) {
  const s = [];
  for (let i = 0; i < 256; i++) {
    s[i] = i;
  }
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key.charCodeAt(i % key.length)) % 256;
    const temp = s[i];
    s[i] = s[j];
    s[j] = temp;
  }
  
  const ciphertextBytes = [];
  for (let i = 0; i < ciphertextHex.length; i += 2) {
    ciphertextBytes.push(parseInt(ciphertextHex.substring(i, i + 2), 16));
  }
  
  let i = 0;
  j = 0;
  const decryptedBytes = [];
  for (let y = 0; y < ciphertextBytes.length; y++) {
    i = (i + 1) % 256;
    j = (j + s[i]) % 256;
    const temp = s[i];
    s[i] = s[j];
    s[j] = temp;
    const k = s[(s[i] + s[j]) % 256];
    decryptedBytes.push(ciphertextBytes[y] ^ k);
  }
  
  return Buffer.from(decryptedBytes).toString('utf8');
}

/**
 * Search songs by keyword
 * @param {string} query 
 * @returns {Promise<Array>} List of songs
 */
async function searchSongs(query) {
  const timestamp = Date.now();
  const response = await client.get('/v3/search/all', {
    params: {
      keyword: query,
      correct: false,
      timestamp,
    },
  });

  if (response.data?.code !== 0 || !response.data?.data) {
    return [];
  }

  const songs = response.data.data.songs || [];
  
  return songs.map(song => ({
    id: song.key,
    title: song.name || song.title || 'Không rõ tên',
    artist: song.artistName || song.artists?.map(a => a.name).join(', ') || 'Nhiều nghệ sĩ',
    thumbnail: song.thumbnail || song.image || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600',
  }));
}

/**
 * Get detailed song info including streams and decrypted lyrics
 * @param {string} songId 
 * @param {string} quality - 'standard' or 'lossless'
 * @returns {Promise<Object>} Formatted song details
 */
async function getSongDetail(songId, quality = 'lossless') {
  const timestamp = Date.now();

  // Fetch song detail and lyric concurrently
  const [detailRes, lyricRes] = await Promise.allSettled([
    client.get(`/v1/song/detail/${songId}`, { params: { key: songId, timestamp } }),
    client.get('/v1/song/lyric/detail', { params: { songKey: songId, timestamp } }),
  ]);

  if (detailRes.status === 'rejected' || detailRes.value.data?.code !== 0 || !detailRes.value.data?.data) {
    const errorMsg = detailRes.status === 'rejected' ? detailRes.reason.message : (detailRes.value.data?.msg || 'Song not found');
    throw new Error(`NCT Song not found: ${errorMsg}`);
  }

  const songData = detailRes.value.data.data;
  
  let lyricText = '';
  let timedLyricText = '';
  if (lyricRes.status === 'fulfilled' && lyricRes.value.data?.code === 0 && lyricRes.value.data?.data) {
    lyricText = lyricRes.value.data.data.content || '';
    timedLyricText = lyricRes.value.data.data.timedLyric || '';
  }

  // Try to fetch and decrypt timedLyric (.lrc file) if available
  let decryptedLrc = '';
  if (timedLyricText && timedLyricText.startsWith('http')) {
    try {
      const lrcRes = await axios.get(timedLyricText, { timeout: 4000 });
      if (lrcRes.data) {
        const cipherText = lrcRes.data.trim().replace(/\s/g, '');
        decryptedLrc = rc4Decrypt('Lyr1cjust4nct', cipherText);
      }
    } catch (err) {
      console.error('[NCT Service] Failed to fetch or decrypt LRC file:', err.message);
    }
  }

  return {
    id: songData.key,
    title: songData.name || 'Không rõ tên',
    artist: songData.artistName || songData.artist?.map(a => a.name).join(', ') || 'Nhiều nghệ sĩ',
    coverUrl: songData.image || songData.bgImage || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600',
    audioUrl: getStreamUrl(songData.streamURL, quality),
    lyric: decryptedLrc || lyricText,
    timedLyric: decryptedLrc || timedLyricText,
    composer: songData.composer || 'Không rõ',
    duration: songData.duration || 0,
    genre: songData.genreName || 'Không rõ',
    rawStreamURL: songData.streamURL // returned for proxy stream resolving
  };
}

/**
 * Get playlist details and all its song items
 * @param {string} playlistId 
 * @returns {Promise<Object>} Playlist and song list
 */
async function getPlaylistDetail(playlistId) {
  const timestamp = Date.now();
  const response = await client.get(`/v1/playlist/detail/${playlistId}`, {
    params: { key: playlistId, timestamp },
  });

  if (response.data?.code !== 0 || !response.data?.data) {
    throw new Error('Playlist not found');
  }

  const playlistData = response.data.data;
  const songs = playlistData.listSong || [];

  const formattedSongs = songs.map(song => ({
    id: song.key,
    title: song.name || 'Không rõ tên',
    artist: song.artistName || song.artist?.map(a => a.name).join(', ') || 'Nhiều nghệ sĩ',
    coverUrl: song.image || song.bgImage || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600',
    audioUrl: getStreamUrl(song.streamURL),
    duration: song.duration || 0,
  }));

  return {
    id: playlistData.key,
    title: playlistData.name || 'Không rõ tên',
    coverUrl: playlistData.image || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600',
    artist: playlistData.artistName || 'Nhiều nghệ sĩ',
    description: playlistData.description || '',
    songs: formattedSongs,
  };
}

/**
 * Get Top 20 V-POP Chart
 * @returns {Promise<Object>} V-POP Chart songs
 */
async function getChart() {
  const timestamp = Date.now();

  // 1. Fetch current charts list to find the key for V-POP
  const listRes = await client.get('/v1/playlist/charts', { params: { timestamp } });
  if (listRes.data?.code !== 0 || !listRes.data?.data) {
    throw new Error('Failed to retrieve charts configuration');
  }

  const charts = listRes.data.data;
  const chartsArray = Array.isArray(charts) ? charts : Object.values(charts);
  const vpopChart = chartsArray.find(c => c.category === 'V-POP' || c.tag === 'V-POP');
  
  let chartKey = vpopChart ? vpopChart.key : '1-1-d163-2026';

  // 2. Fetch the full chart items list
  const detailRes = await client.get(`/v1/playlist/charts/${chartKey}`, {
    params: { key: chartKey, timestamp },
  });

  if (detailRes.data?.code !== 0 || !detailRes.data?.data) {
    throw new Error('Chart not found');
  }

  const chartData = detailRes.data.data;
  const songs = chartData.items || [];

  const formattedChart = songs.slice(0, 20).map((song, index) => ({
    rank: index + 1,
    id: song.key,
    title: song.name || 'Không rõ tên',
    artist: song.artistName || song.artist?.map(a => a.name).join(', ') || 'Nhiều nghệ sĩ',
    coverUrl: song.image || song.bgImage || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600',
    audioUrl: getStreamUrl(song.streamURL),
    duration: song.duration || 0,
  }));

  return {
    chartName: chartData.name || 'Bảng Xếp Hạng Nhạc Việt',
    title: 'Top 20 Nhạc Việt Hot Nhất',
    updatedAt: chartData.pubDate || new Date().toISOString(),
    songs: formattedChart,
  };
}

/**
 * Get autocomplete search suggestions
 * @param {string} query 
 * @returns {Promise<Array>} List of autocomplete strings/objects
 */
async function getSearchSuggestions(query) {
  const timestamp = Date.now();
  try {
    const response = await client.get('/v1/search/suggest', {
      params: {
        keyword: query,
        timestamp,
      },
    });

    if (response.data?.code === 0 && response.data?.data) {
      // Structure might be { songs: [...], artists: [...], playlists: [...] } or direct list
      const data = response.data.data;
      
      // If it has songs/keywords mapping
      if (Array.isArray(data)) {
        return data.map(item => item.name || item);
      }
      
      const suggestions = [];
      if (data.keywords && Array.isArray(data.keywords)) {
        suggestions.push(...data.keywords.map(k => k.name || k));
      }
      if (data.songs && Array.isArray(data.songs)) {
        suggestions.push(...data.songs.map(s => s.name || s.title));
      }
      
      if (suggestions.length > 0) {
        return [...new Set(suggestions)].slice(0, 10);
      }
    }
  } catch (error) {
    console.warn('[NCT Service] Suggest API failed, falling back to search mapping:', error.message);
  }

  // Fallback: Query search API and extract top song titles
  try {
    const searchResults = await searchSongs(query);
    return searchResults.slice(0, 6).map(song => song.title);
  } catch (err) {
    console.error('[NCT Service] Fallback search suggest failed:', err.message);
    return [];
  }
}

module.exports = {
  searchSongs,
  getSongDetail,
  getPlaylistDetail,
  getChart,
  getSearchSuggestions,
  getStreamUrl
};
