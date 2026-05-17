/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Trophy, 
  RotateCcw, 
  Plus, 
  Eraser, 
  Undo2, 
  ChevronDown, 
  Timer, 
  Lightbulb,
  CheckCircle2,
  XCircle,
  Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
type Difficulty = 'easy' | 'medium' | 'hard';

interface SudokuCell {
  value: number;
  isInitial: boolean;
  notes: number[];
  isConflict: boolean;
}

// --- Sudoku Logic Helpers ---
const GRID_SIZE = 9;
const BOX_SIZE = 3;

function isValid(board: number[][], row: number, col: number, num: number): boolean {
  // Check row
  for (let x = 0; x < GRID_SIZE; x++) {
    if (board[row][x] === num) return false;
  }

  // Check column
  for (let x = 0; x < GRID_SIZE; x++) {
    if (board[x][col] === num) return false;
  }

  // Check 3x3 box
  const startRow = row - (row % BOX_SIZE);
  const startCol = col - (col % BOX_SIZE);
  for (let i = 0; i < BOX_SIZE; i++) {
    for (let j = 0; j < BOX_SIZE; j++) {
      if (board[i + startRow][j + startCol] === num) return false;
    }
  }

  return true;
}

function solveSudoku(board: number[][]): boolean {
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (board[row][col] === 0) {
        for (let num = 1; num <= GRID_SIZE; num++) {
          if (isValid(board, row, col, num)) {
            board[row][col] = num;
            if (solveSudoku(board)) return true;
            board[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function generateCompleteGrid(): number[][] {
  const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  
  // Fill diagonal boxes first (they are independent)
  for (let i = 0; i < GRID_SIZE; i += BOX_SIZE) {
    const nums = Array.from({ length: GRID_SIZE }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    let nIdx = 0;
    for (let r = 0; r < BOX_SIZE; r++) {
      for (let c = 0; c < BOX_SIZE; c++) {
        grid[i + r][i + c] = nums[nIdx++];
      }
    }
  }

  solveSudoku(grid);
  return grid;
}

function generatePuzzle(difficulty: Difficulty): { initial: number[][], solution: number[][] } {
  const solution = generateCompleteGrid();
  const initial = solution.map(row => [...row]);
  
  const cellsToRemove = {
    easy: 35,
    medium: 45,
    hard: 55
  }[difficulty];

  let removed = 0;
  while (removed < cellsToRemove) {
    const r = Math.floor(Math.random() * GRID_SIZE);
    const c = Math.floor(Math.random() * GRID_SIZE);
    if (initial[r][c] !== 0) {
      initial[r][c] = 0;
      removed++;
    }
  }

  return { initial, solution };
}

// --- Main App Component ---
export default function App() {
  const [grid, setGrid] = useState<SudokuCell[][]>([]);
  const [solution, setSolution] = useState<number[][]>([]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [time, setTime] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [history, setHistory] = useState<SudokuCell[][][]>([]);

  // Timer logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (!isGameOver && !isPaused) {
      interval = setInterval(() => {
        setTime(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isGameOver, isPaused]);

  const startNewGame = useCallback((diff: Difficulty = difficulty) => {
    const { initial, solution: sol } = generatePuzzle(diff);
    const newGrid: SudokuCell[][] = initial.map(row => 
      row.map(val => ({
        value: val,
        isInitial: val !== 0,
        notes: [],
        isConflict: false
      }))
    );
    setGrid(newGrid);
    setSolution(sol);
    setDifficulty(diff);
    setTime(0);
    setIsGameOver(false);
    setIsPaused(false);
    setSelected(null);
    setHistory([]);
  }, [difficulty]);

  useEffect(() => {
    startNewGame();
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCellClick = (r: number, c: number) => {
    if (isGameOver) return;
    setSelected([r, c]);
  };

  const checkConflicts = (currentGrid: SudokuCell[][]) => {
    const updatedGrid = currentGrid.map(row => row.map(cell => ({ ...cell, isConflict: false })));
    
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const val = updatedGrid[r][c].value;
        if (val === 0) continue;

        // Check row, col, box for conflicts
        let conflict = false;
        
        // Row
        for (let i = 0; i < GRID_SIZE; i++) {
          if (i !== c && updatedGrid[r][i].value === val) conflict = true;
        }
        // Col
        for (let i = 0; i < GRID_SIZE; i++) {
          if (i !== r && updatedGrid[i][c].value === val) conflict = true;
        }
        // Box
        const startRow = r - (r % BOX_SIZE);
        const startCol = c - (c % BOX_SIZE);
        for (let i = 0; i < BOX_SIZE; i++) {
          for (let j = 0; j < BOX_SIZE; j++) {
            const tr = i + startRow;
            const tc = j + startCol;
            if ((tr !== r || tc !== c) && updatedGrid[tr][tc].value === val) conflict = true;
          }
        }

        if (conflict) updatedGrid[r][c].isConflict = true;
      }
    }
    return updatedGrid;
  };

  const updateCellValue = (num: number) => {
    if (!selected || isGameOver) return;
    const [r, c] = selected;
    if (grid[r][c].isInitial) return;

    // Save history
    setHistory(prev => [...prev.slice(-19), grid.map(row => row.map(cell => ({ ...cell })))]);

    const newGrid = grid.map((row, ri) => 
      row.map((cell, ci) => {
        if (ri === r && ci === c) {
          return { ...cell, value: num };
        }
        return cell;
      })
    );

    const validatedGrid = checkConflicts(newGrid);
    setGrid(validatedGrid);

    // Check win condition
    const isFull = validatedGrid.every(row => row.every(cell => cell.value !== 0 && !cell.isConflict));
    if (isFull) {
      setIsGameOver(true);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isGameOver) return;
    const lastState = history[history.length - 1];
    setGrid(lastState);
    setHistory(prev => prev.slice(0, -1));
  };

  const handleReset = () => {
    const resetGrid = grid.map(row => 
      row.map(cell => ({
        ...cell,
        value: cell.isInitial ? cell.value : 0,
        isConflict: false
      }))
    );
    setGrid(resetGrid);
    setHistory([]);
  };

  // Keyboard input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selected || isGameOver) return;
      if (e.key >= '1' && e.key <= '9') {
        updateCellValue(parseInt(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        updateCellValue(0);
      } else if (e.key === 'ArrowUp') {
        setSelected(([r, c]) => [Math.max(0, r - 1), c]);
      } else if (e.key === 'ArrowDown') {
        setSelected(([r, c]) => [Math.min(8, r + 1), c]);
      } else if (e.key === 'ArrowLeft') {
        setSelected(([r, c]) => [r, Math.max(0, c - 1)]);
      } else if (e.key === 'ArrowRight') {
        setSelected(([r, c]) => [r, Math.min(8, c + 1)]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, isGameOver, grid]);

  const isHighlighted = (r: number, c: number) => {
    if (!selected) return false;
    const [sr, sc] = selected;
    if (sr === r && sc === c) return true; // Selected
    if (sr === r || sc === c) return true; // Crosshair
    
    // Same box
    const br = Math.floor(r / BOX_SIZE);
    const bc = Math.floor(c / BOX_SIZE);
    const sbr = Math.floor(sr / BOX_SIZE);
    const sbc = Math.floor(sc / BOX_SIZE);
    return br === sbr && bc === sbc;
  };

  const isSameValue = (val: number) => {
    if (!selected || val === 0) return false;
    const [sr, sc] = selected;
    return grid[sr][sc].value === val;
  };

  return (
    <div id="sudoku-app" className="min-h-screen bg-bg text-text font-sans flex items-center justify-center p-4">
      <div className="w-full max-w-6xl flex flex-col md:flex-row gap-8 items-start justify-center">
        
        {/* Sidebar */}
        <motion.aside 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full md:w-72 flex flex-col gap-6"
        >
          <div className="header-area border-b border-border-subtle pb-4">
            <h1 className="text-4xl font-extrabold tracking-tight uppercase text-accent">Sudoku</h1>
            <div className="flex items-center justify-between mt-2 font-mono text-xl text-text-muted">
              <span className="flex items-center gap-2"><Timer size={20} /> Timer</span>
              <span className="text-text">{formatTime(time)}</span>
            </div>
          </div>

          <div className="stat-card bg-card p-4 rounded-xl border border-border-subtle shadow-sm">
            <div className="stat-label text-[10px] uppercase font-bold tracking-widest text-text-muted mb-2">Difficulty</div>
            <select 
              value={difficulty}
              onChange={(e) => startNewGame(e.target.value as Difficulty)}
              className="w-full bg-bg border border-border-subtle text-text p-2.5 rounded-lg outline-none focus:border-accent transition-colors cursor-pointer font-medium"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div className="controls flex flex-col gap-3">
            <button 
              onClick={() => startNewGame()}
              className="flex items-center justify-center gap-2 bg-accent text-bg py-3 px-4 rounded-xl font-bold hover:opacity-90 transition-all shadow-lg shadow-accent/20"
            >
              <Plus size={18} /> New Game
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={handleUndo}
                disabled={history.length === 0}
                className="flex items-center justify-center gap-2 bg-card border border-border-subtle py-3 px-4 rounded-xl font-semibold hover:bg-border-subtle disabled:opacity-30 transition-all"
              >
                <Undo2 size={16} /> Undo
              </button>
              <button 
                onClick={handleReset}
                className="flex items-center justify-center gap-2 bg-card border border-border-subtle py-3 px-4 rounded-xl font-semibold hover:bg-border-subtle transition-all"
              >
                <RotateCcw size={16} /> Reset
              </button>
            </div>
          </div>

          {/* Number Pad */}
          <div className="numpad grid grid-cols-3 gap-2 mt-auto">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <motion.button
                key={num}
                whileTap={{ scale: 0.95 }}
                onClick={() => updateCellValue(num)}
                className="aspect-square bg-card border border-border-subtle rounded-xl flex items-center justify-center text-xl font-bold hover:border-accent hover:text-accent transition-all"
              >
                {num}
              </motion.button>
            ))}
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => updateCellValue(0)}
              className="col-span-3 py-3 bg-card border border-border-subtle rounded-xl flex items-center justify-center gap-2 font-semibold hover:border-red-400 hover:text-red-400 transition-all"
            >
              <Eraser size={18} /> Clear Cell
            </motion.button>
          </div>
        </motion.aside>

        {/* Main View (Grid) */}
        <motion.main 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex-1 flex flex-col items-center justify-center w-full"
        >
          <div className="grid-container relative w-full max-w-[600px] aspect-square bg-card border-4 border-border-bold rounded-xl overflow-hidden shadow-2xl">
            <div className="w-full h-full grid grid-cols-9 grid-rows-9">
              {grid.map((row, r) => (
                row.map((cell, c) => {
                  const highlighted = isHighlighted(r, c);
                  const isSelected = selected && selected[0] === r && selected[1] === c;
                  const matchesValue = isSameValue(cell.value);
                  
                  // Border logic for 3x3 separation
                  const borderClasses = `
                    border-[0.5px] border-border-subtle
                    ${c % 3 === 2 && c !== 8 ? 'border-r-2 border-r-border-bold' : ''}
                    ${r % 3 === 2 && r !== 8 ? 'border-b-2 border-b-border-bold' : ''}
                  `;

                  return (
                    <div
                      key={`${r}-${c}`}
                      onClick={() => handleCellClick(r, c)}
                      className={`
                        relative flex items-center justify-center text-2xl md:text-3xl cursor-pointer select-none
                        ${borderClasses}
                        ${isSelected ? 'bg-accent !text-bg font-bold z-10 shadow-[0_0_20px_var(--color-accent)]' : 
                          highlighted ? 'bg-highlight' : ''}
                        ${matchesValue && !isSelected ? 'text-accent font-bold' : ''}
                        ${cell.isConflict ? 'bg-red-500/10 !text-red-500' : ''}
                        transition-all duration-100
                      `}
                    >
                      <span className={`
                        ${cell.isInitial ? 'font-bold' : 'font-medium text-accent'}
                        ${isSelected ? '!text-bg' : ''}
                        ${cell.isConflict && !isSelected ? 'animate-shake' : ''}
                      `}>
                        {cell.value !== 0 ? cell.value : ''}
                      </span>
                    </div>
                  );
                })
              ))}
            </div>

            {/* Pause overlay */}
            <AnimatePresence>
              {isPaused && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-20 bg-bg/90 backdrop-blur-sm flex flex-col items-center justify-center p-8"
                >
                  <div className="text-5xl font-black mb-8 text-text-muted tracking-widest uppercase">Paused</div>
                  <button 
                    onClick={() => setIsPaused(false)}
                    className="w-20 h-20 rounded-full bg-accent text-bg flex items-center justify-center hover:scale-110 shadow-2xl shadow-accent/30 transition-all"
                  >
                    <Play size={40} fill="currentColor" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          <div className="mt-8 text-text-muted text-sm font-medium flex gap-6">
            <span className="flex items-center gap-2"><div className="w-3 h-3 bg-card border border-border-subtle rounded"></div> Keyboard 1-9 to fill</span>
            <span className="flex items-center gap-2"><div className="w-3 h-3 bg-accent rounded"></div> Selected cell</span>
          </div>
        </motion.main>
      </div>

      {/* Footer Info */}
      <footer className="mt-8 text-text-muted text-xs flex items-center gap-4">
        <span>Press 1-9 to fill cell</span>
        <span>•</span>
        <span>Keyboard arrows to navigate</span>
      </footer>

      {/* Win Modal */}
      <AnimatePresence>
        {isGameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/60 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-card border border-border-subtle rounded-[2.5rem] p-10 max-w-sm w-full shadow-2xl text-center space-y-6"
            >
              <div className="w-24 h-24 bg-accent rounded-full mx-auto flex items-center justify-center shadow-lg shadow-accent/20">
                <Trophy size={48} className="text-bg" />
              </div>
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-accent italic">FINISHED!</h2>
                <p className="text-text-muted mt-2">You solved the <span className="text-text font-bold uppercase tracking-widest">{difficulty}</span> puzzle in <span className="font-mono font-bold text-text-muted">{formatTime(time)}</span>.</p>
              </div>
              
              <div className="py-2 border-y border-border-subtle">
                <div className="flex justify-around py-2">
                  <div className="text-center">
                    <div className="text-text-muted uppercase text-[10px] font-bold tracking-widest mb-1">Time</div>
                    <div className="text-lg font-bold text-text">{formatTime(time)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-text-muted uppercase text-[10px] font-bold tracking-widest mb-1">Grid</div>
                    <div className="text-lg font-bold text-text">9x9</div>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => startNewGame()}
                className="w-full py-4 bg-accent hover:opacity-90 text-bg rounded-2xl font-bold text-lg shadow-lg shadow-accent/10 transition-all hover:scale-[1.02] active:scale-95"
              >
                Play Again
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-2px); }
          75% { transform: translateX(2px); }
        }
        .animate-shake {
          animation: shake 0.2s cubic-bezier(.36,.07,.19,.97) both;
        }
      `}} />
    </div>
  );
}
