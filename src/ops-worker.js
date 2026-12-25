import {eastern,tick,observe} from './operations.js';
import {publish} from './editions.js';
import {screenProjects,screeningDay} from './project-screen.js';

// BoardX cannot verify the account's current browser allowance from a Worker.
// This build has no browser binding, form dispatcher or public endpoint.
export default {
  async scheduled(event,env){
    const guard=await tick(env.DB,event.scheduledTime);
    const time=eastern(event.scheduledTime);
    // First payment and delivery incidents do not wait for the hourly review.
    // Each UTC day has one durable edition. A failure cannot block fulfillment.
    const tasks=[];
    if(guard.new_project || guard.first_paid || !guard.reviewed)tasks.push(observe(env,time,guard));
    if((!guard.reviewed && !guard.first_paid) || new Date(event.scheduledTime).getUTCMinutes()<5)
      tasks.push(publish(env.DB,event.scheduledTime));
    const ordinal=screeningDay(event.scheduledTime);
    if(env.PROJECT_SCREEN==='awards-v1'&&ordinal>=0&&
       (ordinal===0||new Date(event.scheduledTime).getUTCMinutes()<5)){
      // No browser, mail or Stripe credentials in this operation. Market
      // research cannot delay an order alert or stop the public edition.
      tasks.push(screenProjects(env.DB,event.scheduledTime).catch(()=>console.warn('Award screening unavailable')));
    }
    await Promise.all(tasks);
  }
};
