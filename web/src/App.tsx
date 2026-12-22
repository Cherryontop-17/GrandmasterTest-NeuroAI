import { Assistant } from './components/Assistant'
import { BrainSide } from './components/BrainSide'
import { BrainTest } from './components/BrainTest'
import { Compare } from './components/Compare'
import { Footer, Impact, Limitations, Nav } from './components/Closing'
import { Glance } from './components/Glance'
import { Hero } from './components/Hero'
import { HumanStudy } from './components/HumanStudy'
import { Launchpad } from './components/Launchpad'
import { Methods } from './components/Methods'
import { Results } from './components/Results'
import { Science } from './components/Science'
import { Welcome } from './components/Welcome'

export default function App() {
  return (
    <>
      <Welcome />
      <Nav />
      <main id="main">
        <Hero />
        <Launchpad />
        <BrainTest />
        <Science />
        <BrainSide />
        <Results />
        <Glance />
        <HumanStudy />
        <Compare />
        <Methods />
        <Impact />
        <Limitations />
      </main>
      <Footer />
      <Assistant />
    </>
  )
}
