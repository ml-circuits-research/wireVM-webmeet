// Keep the earlier digest-bound dispatch module reproducible. New campaigns
// use the same registry for both reservation and receipt verification.
import assert from 'node:assert/strict'
import {beforeWriting as legacy,reserve} from '../contrasts74/dispatch.mjs'
import {digest,file} from '../backward31/core.mjs'

export async function beforeWriting(campaign,packet){
  const stage=['rounds131','contrast138'].find(s=>campaign.endsWith(s))
  if(!stage)return legacy(campaign,packet)
  const {registry}=await import('../'+stage+'/submitted.mjs')
  const {where}=await import('../'+stage+'/design.mjs')
  const {entries,order}=registry()
  const group=order.findIndex(t=>t.campaign===campaign&&t.part===packet.i)
  assert(group>=0&&order[group].request===digest(packet),'Unassigned packet')
  reserve(file(where(campaign)+'sent-'+packet.i+'.json'),
    {campaign,group,i:packet.i,packet:digest(packet),index:digest(entries)})
}
