const express = require('express');
const router = express.Router();
const musicController = require('../controllers/musicController');

/**
 * @route GET /api/search
 * @desc Search songs on NhacCuaTui
 */
router.get('/search', musicController.searchSongs);

/**
 * @route GET /api/search/suggest
 * @desc Get search autocomplete suggestions
 */
router.get('/search/suggest', musicController.getSearchSuggestions);

/**
 * @route GET /api/song/:id
 * @desc Get song details and lyrics
 */
router.get('/song/:id', musicController.getSongDetail);

/**
 * @route GET /api/playlist/:id
 * @desc Get playlist details and all song items inside
 */
router.get('/playlist/:id', musicController.getPlaylistDetail);

/**
 * @route GET /api/chart
 * @desc Get Top 20 hottest V-POP songs
 */
router.get('/chart', musicController.getChart);

/**
 * @route GET /api/stream/:songId
 * @desc Proxy stream endpoint for range-supported audio streaming
 */
router.get('/stream/:songId', musicController.getStreamProxy);

module.exports = router;
