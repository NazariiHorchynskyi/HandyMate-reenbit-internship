import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BannerOutlet } from './shared/ui/banner/banner-outlet';

@Component({
  selector: 'app-root',
  imports: [BannerOutlet, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
