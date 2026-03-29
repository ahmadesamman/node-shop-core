
import { Request, Response } from 'express';
import { exec } from 'child_process';

export const runTests = (req: Request, res: Response) => {
  exec('npm test', (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ status: 'error', message: 'Test run failed', error: stderr });
    }
    res.json({ status: 'success', output: stdout });
  });
};

export const runLint = (req: Request, res: Response) => {
  exec('npm run lint', (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ status: 'error', message: 'Lint failed', error: stderr });
    }
    res.json({ status: 'success', output: stdout });
  });
};

export const runBuild = (req: Request, res: Response) => {
  exec('npm run build', (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ status: 'error', message: 'Build failed', error: stderr });
    }
    res.json({ status: 'success', output: stdout });
  });
};
