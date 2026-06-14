const axios = require('axios');
const nctService = require('../services/nctService');
const cacheService = require('../services/cacheService');

/**
 * Controller handler for song search
 */
async function searchSongs(req, res, next) {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Missing search query q' });
  }

  const cacheKey = `search_${query.trim().toLowerCase()}`;
  const cachedData = cacheService.get(cacheKey);
  if (cachedData) {
    console.log(`[Backend Cache] Hit for search: ${query}`);
    return res.json(cachedData);
  }

  try {
    const formattedResults = await nctService.searchSongs(query);
    if (formattedResults.length === 0) {
      return res.status(404).json({ error: 'No search results found' });
    }

    // Cache search results for 5 minutes (300 seconds)
    cacheService.set(cacheKey, formattedResults, 300);
    res.json(formattedResults);
  } catch (error) {
    next(error);
  }
}

/**
 * Controller handler for song detail
 */
async function getSongDetail(req, res, next) {
  const songId = req.params.id;
  if (!songId) {
    return res.status(400).json({ error: 'Missing song key' });
  }

  const quality = req.query.quality || 'lossless';
  const cacheKey = `song_${songId}_${quality}`;
  const cachedData = cacheService.get(cacheKey);
  if (cachedData) {
    console.log(`[Backend Cache] Hit for song detail: ${songId} (${quality})`);
    return res.json(cachedData);
  }

  try {
    const formattedSong = await nctService.getSongDetail(songId, quality);
    
    // Cache song details for 10 minutes (600 seconds)
    cacheService.set(cacheKey, formattedSong, 600);
    res.json(formattedSong);
  } catch (error) {
    // If it's a song not found, return 404
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
}

/**
 * Controller handler for playlist detail
 */
async function getPlaylistDetail(req, res, next) {
  const playlistId = req.params.id;
  if (!playlistId) {
    return res.status(400).json({ error: 'Missing playlist key' });
  }

  const cacheKey = `playlist_${playlistId}`;
  const cachedData = cacheService.get(cacheKey);
  if (cachedData) {
    console.log(`[Backend Cache] Hit for playlist: ${playlistId}`);
    return res.json(cachedData);
  }

  try {
    const result = await nctService.getPlaylistDetail(playlistId);
    
    // Cache playlist details for 15 minutes (900 seconds)
    cacheService.set(cacheKey, result, 900);
    res.json(result);
  } catch (error) {
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    next(error);
  }
}

/**
 * Controller handler for chart
 */
async function getChart(req, res, next) {
  const cacheKey = 'chart';
  const cachedData = cacheService.get(cacheKey);
  if (cachedData) {
    console.log('[Backend Cache] Hit for V-POP Chart');
    return res.json(cachedData);
  }

  try {
    const result = await nctService.getChart();
    
    // Cache chart for 15 minutes (900 seconds)
    cacheService.set(cacheKey, result, 900);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Controller handler for autocomplete suggestions
 */
async function getSearchSuggestions(req, res, next) {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Missing suggestion query q' });
  }

  const cacheKey = `suggest_${query.trim().toLowerCase()}`;
  const cachedData = cacheService.get(cacheKey);
  if (cachedData) {
    console.log(`[Backend Cache] Hit for suggestion: ${query}`);
    return res.json(cachedData);
  }

  try {
    const suggestions = await nctService.getSearchSuggestions(query);
    
    // Cache suggestions for 5 minutes (300 seconds)
    cacheService.set(cacheKey, suggestions, 300);
    res.json(suggestions);
  } catch (error) {
    next(error);
  }
}

/**
 * Proxy stream endpoint handler to stream audio files from NCT servers.
 * Supports HTTP Range Requests for seek functionality in Flutter.
 */
async function getStreamProxy(req, res, next) {
  const songId = req.params.songId;
  if (!songId) {
    return res.status(400).json({ error: 'Missing songId parameter' });
  }

  try {
    // 1. Resolve song details to get the streaming URL.
    // Quality is set to lossless/320kbps by default.
    const quality = req.query.quality || 'lossless';
    const songDetails = await nctService.getSongDetail(songId, quality);
    const audioUrl = songDetails.audioUrl;

    if (!audioUrl) {
      return res.status(404).json({ error: 'Audio stream URL not found for this song' });
    }

    console.log(`[Stream Proxy] Proxying audio stream for song: ${songId} -> ${audioUrl}`);

    // 2. Prepare headers for requesting audio from NCT
    const requestHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.nhaccuatui.com/',
    };

    // Forward Range header if present (crucial for seek in Flutter)
    if (req.headers.range) {
      requestHeaders['Range'] = req.headers.range;
      console.log(`[Stream Proxy] Forwarding Range header: ${req.headers.range}`);
    }

    // 3. Make range request to the NCT audio stream URL
    const audioResponse = await axios.get(audioUrl, {
      headers: requestHeaders,
      responseType: 'stream',
      timeout: 20000 // 20 seconds timeout
    });

    // 4. Set appropriate headers in our response
    res.status(audioResponse.status);

    const importantHeaders = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'cache-control'
    ];

    importantHeaders.forEach(header => {
      if (audioResponse.headers[header]) {
        res.setHeader(header, audioResponse.headers[header]);
      }
    });

    // 5. Pipe the data stream back to the client
    audioResponse.data.pipe(res);

    // Handle stream errors
    audioResponse.data.on('error', (err) => {
      console.error(`[Stream Proxy] Error streaming audio for ${songId}:`, err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error playing audio stream', details: err.message });
      }
    });

  } catch (error) {
    console.error(`[Stream Proxy] Failed to proxy stream for ${songId}:`, error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to retrieve or stream audio file', details: error.message });
    }
  }
}

module.exports = {
  searchSongs,
  getSongDetail,
  getPlaylistDetail,
  getChart,
  getSearchSuggestions,
  getStreamProxy
};
