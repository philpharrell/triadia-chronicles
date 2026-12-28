/** Welcher Dienst gehört zum eigenen Posten? */
import { recipeOf } from '../../economy/production';
import type { Services } from '../services';
import { isOpen } from '../town';
import type { Job, Worker } from '../worker';
import { IndoorPost, PlantationPost } from './operate';
import { PolicePost } from './police';
import { TraderPost } from './trade';
import { WorkshopPost } from './workshop';

/** Null ohne Posten oder solange das Gebäude ruht. */
export function findDuty(services: Services, worker: Worker): Job | null {
  const building = worker.postId === null ? null : services.town.find(worker.postId);
  if (!building || building.operatorId !== worker.citizen.id || !isOpen(building)) return null;
  const recipe = recipeOf(building.type);
  if (recipe) return new WorkshopPost(services, worker, building, recipe);
  switch (building.type) {
    case 'plantation': return new PlantationPost(services, worker, building);
    case 'police': return new PolicePost(services, worker, building);
    case 'market': return new TraderPost(services, worker, building);
    default: return new IndoorPost(services, worker, building);
  }
}
